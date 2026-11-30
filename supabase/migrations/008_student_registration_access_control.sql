-- ============================================================================
-- ROZGARX: ₹199 STUDENT REGISTRATION FEE & PLATFORM ACCESS CONTROL MIGRATION
-- PostgreSQL Migration: 008_student_registration_access_control.sql
-- ============================================================================

-- 1. Track ₹199 Student Registration Fee Payment & Access Activation on candidates
ALTER TABLE public.candidates
    ADD COLUMN IF NOT EXISTS registration_fee_paid BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS registration_fee_amount NUMERIC(10, 2) NOT NULL DEFAULT 199.00,
    ADD COLUMN IF NOT EXISTS registration_paid_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_candidates_reg_fee_paid
    ON public.candidates(registration_fee_paid);

-- 2. Prevent candidates from self-escalating registration_fee_paid via client RLS
DROP POLICY IF EXISTS candidates_read_own_profile ON public.candidates;
CREATE POLICY candidates_read_own_profile ON public.candidates
    FOR SELECT TO authenticated
    USING (profile_id = auth.uid() OR public.is_super_admin());

DROP POLICY IF EXISTS candidates_update_own_profile ON public.candidates;
CREATE POLICY candidates_update_own_profile ON public.candidates
    FOR UPDATE TO authenticated
    USING (profile_id = auth.uid() OR public.is_super_admin())
    WITH CHECK (
        public.is_super_admin()
        OR (
            profile_id = auth.uid()
            AND registration_fee_paid = (
                SELECT c.registration_fee_paid
                FROM public.candidates c
                WHERE c.id = candidates.id
                LIMIT 1
            )
            AND registration_fee_amount = (
                SELECT c.registration_fee_amount
                FROM public.candidates c
                WHERE c.id = candidates.id
                LIMIT 1
            )
        )
    );

-- 3. Enforce ₹199 Registration Fee Payment Before Candidates Can Submit Job Applications
DROP POLICY IF EXISTS candidates_insert_application ON public.job_applications;
CREATE POLICY candidates_insert_application ON public.job_applications
    FOR INSERT TO authenticated
    WITH CHECK (
        candidate_id = public.get_current_candidate_id()
        AND EXISTS (
            SELECT 1 FROM public.candidates c
            WHERE c.id = job_applications.candidate_id
              AND c.registration_fee_paid = TRUE
        )
        AND EXISTS (
            SELECT 1 FROM public.jobs
            WHERE jobs.id = job_applications.job_id
              AND jobs.status = 'approved'
        )
    );

-- 4. Clean website_settings brand defaults away from legacy government-style portal naming
ALTER TABLE public.website_settings
    ALTER COLUMN site_name SET DEFAULT 'RozgarX',
    ALTER COLUMN logo_text SET DEFAULT 'RozgarX';

UPDATE public.website_settings
SET site_name = 'RozgarX',
    logo_text = 'RozgarX'
WHERE site_name = 'MahaJobs' OR logo_text = 'MahaJobs';
