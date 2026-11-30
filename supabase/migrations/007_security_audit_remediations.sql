-- ============================================================================
-- MAHAJOBS / ROZGARX: SECURITY, PRIVACY & COMPLIANCE REMEDIATION MIGRATION
-- PostgreSQL Migration: 007_security_audit_remediations.sql
-- ============================================================================

-- 1. Harden search_path on SECURITY DEFINER functions from 003_sms_otp_registration.sql
ALTER FUNCTION public.check_phone_registered(VARCHAR) SET search_path = public, pg_temp;
ALTER FUNCTION public.check_and_increment_rate_limit(VARCHAR, VARCHAR, INT, INT) SET search_path = public, pg_temp;
ALTER FUNCTION public.record_otp_challenge(VARCHAR, VARCHAR, VARCHAR, VARCHAR, INT) SET search_path = public, pg_temp;
ALTER FUNCTION public.consume_registration_approval(VARCHAR, VARCHAR, VARCHAR) SET search_path = public, pg_temp;
ALTER FUNCTION public.cleanup_expired_otp_records() SET search_path = public, pg_temp;

-- 2. Atomic OTP Verification Attempt Counter with Row Locking (Prevents Brute-Force Race Conditions)
CREATE OR REPLACE FUNCTION public.increment_otp_verify_attempt(
    p_challenge_id UUID,
    p_phone VARCHAR,
    p_purpose VARCHAR,
    p_max_attempts INT DEFAULT 5
)
RETURNS TABLE (
    allowed BOOLEAN,
    attempt_number INT,
    remaining_attempts INT,
    challenge_status VARCHAR,
    message TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_challenge RECORD;
    v_new_attempts INT;
BEGIN
    SELECT * INTO v_challenge
    FROM public.otp_challenges
    WHERE id = p_challenge_id AND phone = p_phone
    FOR UPDATE;

    IF NOT FOUND THEN
        RETURN QUERY SELECT FALSE, 0, 0, 'not_found'::VARCHAR, 'Invalid or expired OTP session. Please request a new OTP.'::TEXT;
        RETURN;
    END IF;

    IF v_challenge.purpose <> p_purpose THEN
        RETURN QUERY SELECT FALSE, COALESCE(v_challenge.verify_attempts, 0), 0, 'purpose_mismatch'::VARCHAR, 'OTP session does not match requested registration role.'::TEXT;
        RETURN;
    END IF;

    IF v_challenge.status <> 'pending' THEN
        RETURN QUERY SELECT FALSE, COALESCE(v_challenge.verify_attempts, 0), 0, v_challenge.status::VARCHAR, ('OTP is already ' || v_challenge.status || '. Please request a new OTP.')::TEXT;
        RETURN;
    END IF;

    IF NOW() > v_challenge.expires_at THEN
        UPDATE public.otp_challenges
        SET status = 'expired'
        WHERE id = p_challenge_id;

        RETURN QUERY SELECT FALSE, COALESCE(v_challenge.verify_attempts, 0), 0, 'expired'::VARCHAR, 'OTP has expired. Please request a new code.'::TEXT;
        RETURN;
    END IF;

    IF COALESCE(v_challenge.verify_attempts, 0) >= p_max_attempts THEN
        UPDATE public.otp_challenges
        SET status = 'failed'
        WHERE id = p_challenge_id;

        RETURN QUERY SELECT FALSE, COALESCE(v_challenge.verify_attempts, 0), 0, 'failed'::VARCHAR, 'Maximum verification attempts exceeded. Please request a new OTP.'::TEXT;
        RETURN;
    END IF;

    v_new_attempts := COALESCE(v_challenge.verify_attempts, 0) + 1;

    UPDATE public.otp_challenges
    SET verify_attempts = v_new_attempts
    WHERE id = p_challenge_id;

    RETURN QUERY SELECT
        TRUE,
        v_new_attempts,
        GREATEST(0, p_max_attempts - v_new_attempts),
        'pending'::VARCHAR,
        'OK'::TEXT;
END;
$$;

REVOKE ALL ON FUNCTION public.increment_otp_verify_attempt(UUID, VARCHAR, VARCHAR, INT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.increment_otp_verify_attempt(UUID, VARCHAR, VARCHAR, INT) TO service_role;

-- 3. Harden verify_challenge_and_approve to validate purpose and search_path
CREATE OR REPLACE FUNCTION public.verify_challenge_and_approve(
    p_challenge_id UUID,
    p_phone VARCHAR,
    p_role VARCHAR,
    p_token_hash VARCHAR,
    p_approval_minutes INT DEFAULT 10
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_challenge RECORD;
    v_expected_purpose VARCHAR;
BEGIN
    v_expected_purpose := p_role || '_registration';

    SELECT * INTO v_challenge
    FROM public.otp_challenges
    WHERE id = p_challenge_id AND phone = p_phone
    FOR UPDATE;

    IF NOT FOUND THEN
        RETURN FALSE;
    END IF;

    IF v_challenge.purpose <> v_expected_purpose THEN
        RETURN FALSE;
    END IF;

    IF v_challenge.status <> 'pending' THEN
        RETURN FALSE;
    END IF;

    IF COALESCE(v_challenge.verify_attempts, 0) > 5 THEN
        UPDATE public.otp_challenges SET status = 'failed' WHERE id = p_challenge_id;
        RETURN FALSE;
    END IF;

    IF NOW() > v_challenge.expires_at THEN
        UPDATE public.otp_challenges SET status = 'expired' WHERE id = p_challenge_id;
        RETURN FALSE;
    END IF;

    UPDATE public.otp_challenges
    SET status = 'verified',
        verified_at = NOW()
    WHERE id = p_challenge_id;

    INSERT INTO public.registration_approvals (
        phone,
        role,
        token_hash,
        expires_at
    )
    VALUES (
        p_phone,
        p_role,
        p_token_hash,
        NOW() + (p_approval_minutes || ' minutes')::INTERVAL
    );

    RETURN TRUE;
END;
$$;

REVOKE ALL ON FUNCTION public.verify_challenge_and_approve(UUID, VARCHAR, VARCHAR, VARCHAR, INT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.verify_challenge_and_approve(UUID, VARCHAR, VARCHAR, VARCHAR, INT) TO service_role;

-- 4. Fix PostgreSQL FOR ALL RLS Trap on public.candidate_resumes
-- Splitting policies prevents applied employers from deleting or modifying candidate resume records.
DROP POLICY IF EXISTS candidate_resumes_policy ON public.candidate_resumes;
DROP POLICY IF EXISTS candidate_resumes_select ON public.candidate_resumes;
DROP POLICY IF EXISTS candidate_resumes_insert ON public.candidate_resumes;
DROP POLICY IF EXISTS candidate_resumes_update ON public.candidate_resumes;
DROP POLICY IF EXISTS candidate_resumes_delete ON public.candidate_resumes;

CREATE POLICY candidate_resumes_select ON public.candidate_resumes
    FOR SELECT TO authenticated
    USING (
        candidate_id = public.get_current_candidate_id()
        OR public.is_super_admin()
        OR EXISTS (
            SELECT 1 FROM public.job_applications ja
            JOIN public.jobs j ON ja.job_id = j.id
            WHERE ja.candidate_id = candidate_resumes.candidate_id
              AND j.employer_id = public.get_current_employer_id()
        )
    );

CREATE POLICY candidate_resumes_insert ON public.candidate_resumes
    FOR INSERT TO authenticated
    WITH CHECK (candidate_id = public.get_current_candidate_id() OR public.is_super_admin());

CREATE POLICY candidate_resumes_update ON public.candidate_resumes
    FOR UPDATE TO authenticated
    USING (candidate_id = public.get_current_candidate_id() OR public.is_super_admin())
    WITH CHECK (candidate_id = public.get_current_candidate_id() OR public.is_super_admin());

CREATE POLICY candidate_resumes_delete ON public.candidate_resumes
    FOR DELETE TO authenticated
    USING (candidate_id = public.get_current_candidate_id() OR public.is_super_admin());

-- 5. Tighten Storage Ownership Policies for company-logos and avatars buckets
DROP POLICY IF EXISTS "auth_upload_logos_avatars" ON storage.objects;
DROP POLICY IF EXISTS "auth_update_own_logos_avatars" ON storage.objects;
DROP POLICY IF EXISTS "auth_delete_own_logos_avatars" ON storage.objects;

CREATE POLICY "auth_upload_logos_avatars" ON storage.objects
    FOR INSERT TO authenticated
    WITH CHECK (
        bucket_id IN ('company-logos', 'avatars')
        AND (auth.uid()::text = (storage.foldername(name))[1] OR public.is_super_admin())
    );

CREATE POLICY "auth_update_own_logos_avatars" ON storage.objects
    FOR UPDATE TO authenticated
    USING (
        bucket_id IN ('company-logos', 'avatars')
        AND (auth.uid()::text = (storage.foldername(name))[1] OR public.is_super_admin())
    )
    WITH CHECK (
        bucket_id IN ('company-logos', 'avatars')
        AND (auth.uid()::text = (storage.foldername(name))[1] OR public.is_super_admin())
    );

CREATE POLICY "auth_delete_own_logos_avatars" ON storage.objects
    FOR DELETE TO authenticated
    USING (
        bucket_id IN ('company-logos', 'avatars')
        AND (auth.uid()::text = (storage.foldername(name))[1] OR public.is_super_admin())
    );

-- 6. Tighten recruitment_requests_insert to enforce non-empty validated inputs & pending status
DROP POLICY IF EXISTS recruitment_requests_insert ON public.recruitment_requests;

CREATE POLICY recruitment_requests_insert ON public.recruitment_requests
    FOR INSERT TO public
    WITH CHECK (
        length(trim(company_name)) >= 2
        AND length(trim(contact_person)) >= 2
        AND length(trim(contact_email)) >= 5
        AND length(trim(contact_phone)) >= 8
        AND required_employees > 0
        AND COALESCE(status, 'pending') = 'pending'
    );

-- 7. Candidate Registration Fee (₹199), Grievance Redressal, and DPDP Legal Acceptance Tables
CREATE TABLE IF NOT EXISTS public.candidate_payments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    candidate_id UUID REFERENCES public.candidates(id) ON DELETE CASCADE,
    user_id UUID NOT NULL,
    amount NUMERIC(10, 2) NOT NULL DEFAULT 199.00 CHECK (amount >= 0),
    currency VARCHAR(10) NOT NULL DEFAULT 'INR',
    payment_purpose VARCHAR(100) NOT NULL DEFAULT 'candidate_registration',
    payment_gateway VARCHAR(50) NOT NULL DEFAULT 'razorpay',
    order_id VARCHAR(150),
    payment_id VARCHAR(150) UNIQUE,
    status VARCHAR(50) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'paid', 'failed', 'refunded')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.candidate_payments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS candidate_payments_select_own ON public.candidate_payments;
DROP POLICY IF EXISTS candidate_payments_admin_all ON public.candidate_payments;

CREATE POLICY candidate_payments_select_own ON public.candidate_payments
    FOR SELECT TO authenticated
    USING (
        candidate_id = public.get_current_candidate_id()
        OR user_id = auth.uid()
        OR public.is_super_admin()
    );

CREATE POLICY candidate_payments_admin_all ON public.candidate_payments
    FOR ALL TO authenticated
    USING (public.is_super_admin())
    WITH CHECK (public.is_super_admin());

CREATE TABLE IF NOT EXISTS public.grievance_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID,
    ticket_id VARCHAR(50) UNIQUE NOT NULL,
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255) NOT NULL,
    phone VARCHAR(20),
    category VARCHAR(100) NOT NULL,
    subject VARCHAR(255) NOT NULL,
    description TEXT NOT NULL,
    status VARCHAR(50) NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_review', 'resolved', 'closed')),
    admin_notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.grievance_requests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS grievance_requests_select_own ON public.grievance_requests;
DROP POLICY IF EXISTS grievance_requests_insert_own ON public.grievance_requests;
DROP POLICY IF EXISTS grievance_requests_admin_all ON public.grievance_requests;

CREATE POLICY grievance_requests_select_own ON public.grievance_requests
    FOR SELECT TO authenticated
    USING (user_id = auth.uid() OR public.is_super_admin());

CREATE POLICY grievance_requests_insert_own ON public.grievance_requests
    FOR INSERT TO authenticated
    WITH CHECK (
        user_id = auth.uid()
        AND COALESCE(status, 'open') = 'open'
        AND admin_notes IS NULL
    );

CREATE POLICY grievance_requests_admin_all ON public.grievance_requests
    FOR ALL TO authenticated
    USING (public.is_super_admin())
    WITH CHECK (public.is_super_admin());

CREATE TABLE IF NOT EXISTS public.legal_acceptances (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL,
    role VARCHAR(50) NOT NULL CHECK (role IN ('candidate', 'employer')),
    policy_version VARCHAR(50) NOT NULL,
    accepted_terms BOOLEAN NOT NULL DEFAULT FALSE,
    accepted_privacy BOOLEAN NOT NULL DEFAULT FALSE,
    accepted_refund_policy BOOLEAN NOT NULL DEFAULT FALSE,
    accepted_non_guarantee BOOLEAN NOT NULL DEFAULT FALSE,
    ip_hash VARCHAR(64),
    user_agent TEXT,
    accepted_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.legal_acceptances ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS legal_acceptances_select_own ON public.legal_acceptances;
DROP POLICY IF EXISTS legal_acceptances_insert_own ON public.legal_acceptances;

CREATE POLICY legal_acceptances_select_own ON public.legal_acceptances
    FOR SELECT TO authenticated
    USING (user_id = auth.uid() OR public.is_super_admin());

CREATE POLICY legal_acceptances_insert_own ON public.legal_acceptances
    FOR INSERT TO authenticated
    WITH CHECK (user_id = auth.uid());

-- 8. Remove placeholder .gov.in contact default from website_settings
ALTER TABLE public.website_settings
    ALTER COLUMN contact_email SET DEFAULT 'support@rozgarx.com';

UPDATE public.website_settings
SET contact_email = 'support@rozgarx.com'
WHERE contact_email = 'support@mahajobs.gov.in';

-- 9. Explicit Least-Privilege Schema, Sequence & Table Grants
-- Fresh PostgreSQL/Supabase schemas created via direct SQL do not automatically grant
-- PostgREST role privileges. Configure explicit least-privilege grants gated by RLS.
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO service_role;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated;

-- Strictly private/internal tables: zero direct PostgREST access for anon or authenticated
REVOKE ALL ON public.otp_challenges FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.otp_rate_limits FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.registration_approvals FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.payment_webhook_events FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.user_roles FROM PUBLIC, anon, authenticated;

-- Audit logs: read-only for authenticated super_admin (RLS enforced); immutable to client writes
REVOKE ALL ON public.audit_logs FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.audit_logs TO authenticated;

-- Public read-only catalog & active job discovery tables
REVOKE ALL ON public.states, public.districts, public.cities, public.talukas,
    public.job_categories, public.subscription_plans, public.featured_job_plans,
    public.advertisements, public.website_settings, public.jobs, public.companies,
    public.featured_jobs FROM PUBLIC, anon;

GRANT SELECT ON public.states, public.districts, public.cities, public.talukas,
    public.job_categories, public.subscription_plans, public.featured_job_plans,
    public.advertisements, public.website_settings, public.jobs, public.companies,
    public.featured_jobs TO anon, authenticated;

-- Public recruitment matchmaking form: anonymous/authenticated can submit validated leads only
REVOKE ALL ON public.recruitment_requests FROM PUBLIC, anon;
GRANT INSERT ON public.recruitment_requests TO anon, authenticated;
GRANT SELECT, UPDATE, DELETE ON public.recruitment_requests TO authenticated;

-- Authenticated user-scoped & admin-scoped tables (enforced row-by-row via RLS)
REVOKE ALL ON public.profiles, public.candidates, public.candidate_education,
    public.candidate_experience, public.candidate_skills, public.candidate_resumes,
    public.candidate_payments, public.employers, public.employer_documents,
    public.employer_subscriptions, public.job_credits, public.credit_transactions,
    public.payments, public.job_applications, public.application_status_history,
    public.saved_jobs, public.job_alerts, public.notifications, public.reports,
    public.support_tickets, public.grievance_requests, public.legal_acceptances FROM PUBLIC, anon;

GRANT SELECT, INSERT, UPDATE, DELETE ON
    public.profiles, public.candidates, public.candidate_education,
    public.candidate_experience, public.candidate_skills, public.candidate_resumes,
    public.employers, public.companies, public.employer_documents,
    public.employer_subscriptions, public.job_credits, public.credit_transactions,
    public.payments, public.jobs, public.featured_jobs, public.job_applications,
    public.application_status_history, public.saved_jobs, public.job_alerts,
    public.notifications, public.reports, public.support_tickets,
    public.grievance_requests, public.legal_acceptances,
    public.advertisements, public.website_settings, public.subscription_plans,
    public.featured_job_plans, public.districts, public.job_categories
    TO authenticated;

GRANT SELECT ON public.candidate_payments TO authenticated;
GRANT INSERT, UPDATE, DELETE ON public.candidate_payments TO authenticated;
-- (Note: candidate_payments_admin_all restricts writes strictly to is_super_admin(), while candidate_payments_select_own allows own SELECT)

