-- ============================================================================
-- ROZGARX: FREE JOB SEEKER ACCESS + OPTIONAL CAREER TOOLKIT
-- PostgreSQL Migration: 011_free_candidate_access_optional_toolkit.sql
--
-- Business model change (Dec 2026):
--   * Any logged-in, non-suspended user can read approved jobs and verified
--     companies (incl. HR contact details) and apply to jobs. No payment needed.
--   * The optional ₹199 + 18% GST "Career Toolkit" (registration_fee_paid +
--     registration_expires_at) now only gates premium tools such as Direct HR
--     Chat. Those chat/storage policies keep using public.is_paid_candidate().
--   * Anonymous visitors still cannot read jobs/companies through PostgREST;
--     they get masked listings from /api/jobs and /api/companies only.
-- ============================================================================

-- 1. Helper: authenticated user who is not a suspended candidate
CREATE OR REPLACE FUNCTION public.is_active_registered_user()
RETURNS BOOLEAN
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
  SELECT auth.uid() IS NOT NULL
    AND NOT EXISTS (
      SELECT 1
      FROM public.candidates c
      WHERE c.profile_id = auth.uid()
        AND COALESCE(c.is_suspended, false) = true
    );
$$;

REVOKE ALL ON FUNCTION public.is_active_registered_user() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_active_registered_user() TO authenticated, service_role;

-- 2. Companies: verified companies readable by any active registered user
DROP POLICY IF EXISTS "paid_candidates_and_owners_view_companies" ON public.companies;
DROP POLICY IF EXISTS "registered_users_and_owners_view_companies" ON public.companies;
CREATE POLICY "registered_users_and_owners_view_companies" ON public.companies
  FOR SELECT TO authenticated
  USING (
    (verification_status::text = 'Verified'::text AND public.is_active_registered_user())
    OR employer_id = public.get_current_employer_id()
    OR public.is_super_admin()
  );

-- 3. Jobs: live approved jobs readable by any active registered user
DROP POLICY IF EXISTS "paid_candidates_and_owners_view_jobs" ON public.jobs;
DROP POLICY IF EXISTS "registered_users_and_owners_view_jobs" ON public.jobs;
CREATE POLICY "registered_users_and_owners_view_jobs" ON public.jobs
  FOR SELECT TO authenticated
  USING (
    (
      status::text = 'approved'::text
      AND (application_deadline IS NULL OR application_deadline >= CURRENT_DATE)
      AND expires_at > NOW()
      AND created_at > (NOW() - INTERVAL '30 days')
      AND public.is_active_registered_user()
    )
    OR employer_id = public.get_current_employer_id()
    OR public.is_super_admin()
  );

-- 4. Job applications: free for any non-suspended candidate
DROP POLICY IF EXISTS candidates_insert_application ON public.job_applications;
CREATE POLICY candidates_insert_application ON public.job_applications
    FOR INSERT TO authenticated
    WITH CHECK (
        candidate_id = public.get_current_candidate_id()
        AND EXISTS (
            SELECT 1 FROM public.candidates c
            WHERE c.id = job_applications.candidate_id
              AND COALESCE(c.is_suspended, false) = false
        )
        AND EXISTS (
            SELECT 1 FROM public.jobs
            WHERE jobs.id = job_applications.job_id
              AND jobs.status = 'approved'
        )
    );
