-- ============================================================================
-- MAHAJOBS / ROZGARX: MIGRATION 009
-- Student Dashboard, Profile Photo (<50KB WebP), Resume Storage, GST Payments,
-- Strict Paid-Access RLS on Companies/Jobs, and Real-Time HR Direct Chat
-- ============================================================================

-- 1. Extend candidates table for profile completion, WebP avatar, and CV metadata
ALTER TABLE public.candidates
  ADD COLUMN IF NOT EXISTS profile_photo_url TEXT,
  ADD COLUMN IF NOT EXISTS profile_photo_path TEXT,
  ADD COLUMN IF NOT EXISTS profile_photo_updated_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS resume_url TEXT,
  ADD COLUMN IF NOT EXISTS resume_file_name VARCHAR(255),
  ADD COLUMN IF NOT EXISTS resume_uploaded_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS profile_completion_pct INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS preferred_roles JSONB DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS preferred_districts JSONB DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS languages_known JSONB DEFAULT '["Marathi","English"]'::jsonb;

ALTER TABLE public.candidate_resumes
  ADD COLUMN IF NOT EXISTS mime_type VARCHAR(150),
  ADD COLUMN IF NOT EXISTS storage_path TEXT,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();

-- 2. Extend candidate_payments with itemized GST (Rs. 199 + 18% GST = Rs. 234.82),
-- receipts, failure tracking, and anti-duplicate unique paid index
ALTER TABLE public.candidate_payments
  ADD COLUMN IF NOT EXISTS base_amount NUMERIC(10, 2) NOT NULL DEFAULT 199.00,
  ADD COLUMN IF NOT EXISTS gst_rate NUMERIC(5, 2) NOT NULL DEFAULT 18.00,
  ADD COLUMN IF NOT EXISTS gst_amount NUMERIC(10, 2) NOT NULL DEFAULT 35.82,
  ADD COLUMN IF NOT EXISTS receipt_number VARCHAR(64),
  ADD COLUMN IF NOT EXISTS failure_reason TEXT,
  ADD COLUMN IF NOT EXISTS verified_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS metadata JSONB DEFAULT '{}'::jsonb;

ALTER TABLE public.candidate_payments
  ALTER COLUMN amount SET DEFAULT 234.82;

-- Preserve historical pre-GST ₹199 paid rows accurately without altering paid amounts
UPDATE public.candidate_payments
SET
  gst_amount = GREATEST(0.00, ROUND(amount - base_amount, 2)),
  gst_rate = CASE WHEN amount <= 199.00 THEN 0.00 ELSE 18.00 END,
  receipt_number = COALESCE(receipt_number, 'REC-' || UPPER(SUBSTRING(REPLACE(id::text, '-', ''), 1, 10))),
  verified_at = COALESCE(verified_at, created_at)
WHERE status = 'paid' AND (receipt_number IS NULL OR amount <= 199.00);

CREATE UNIQUE INDEX IF NOT EXISTS idx_candidate_payments_unique_paid_registration
  ON public.candidate_payments (user_id, payment_purpose)
  WHERE status = 'paid' AND payment_purpose = 'candidate_registration';

CREATE UNIQUE INDEX IF NOT EXISTS idx_candidate_payments_order_id_unique
  ON public.candidate_payments (order_id)
  WHERE order_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_candidate_payments_payment_id
  ON public.candidate_payments (payment_id)
  WHERE payment_id IS NOT NULL;

-- 3. Dedicated student-profiles Supabase Storage Bucket (< 50 KB, WebP only, private)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'student-profiles',
  'student-profiles',
  false,
  51200,
  ARRAY['image/webp']::text[]
)
ON CONFLICT (id) DO UPDATE SET
  public = false,
  file_size_limit = 51200,
  allowed_mime_types = ARRAY['image/webp']::text[];

-- Harden candidate-resumes bucket limits as well
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'candidate-resumes',
  'candidate-resumes',
  false,
  10485760,
  ARRAY[
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ]::text[]
)
ON CONFLICT (id) DO UPDATE SET
  public = false,
  file_size_limit = 10485760,
  allowed_mime_types = ARRAY[
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ]::text[];

-- 4. Security Helper: Check whether the current authenticated user is a verified Paid Student
CREATE OR REPLACE FUNCTION public.is_paid_candidate()
RETURNS BOOLEAN
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.candidates c
    JOIN public.profiles p ON c.profile_id = p.id
    WHERE (c.profile_id = auth.uid() OR p.id = auth.uid() OR p.user_id = auth.uid())
      AND c.registration_fee_paid = true
      AND COALESCE(c.is_suspended, false) = false
  );
$$;

-- 5. Direct Chat Tables between Paid Students and Company HR
CREATE TABLE IF NOT EXISTS public.hr_conversations (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  candidate_id UUID NOT NULL REFERENCES public.candidates(id) ON DELETE CASCADE,
  employer_id UUID NOT NULL REFERENCES public.employers(id) ON DELETE CASCADE,
  company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  job_id UUID REFERENCES public.jobs(id) ON DELETE SET NULL,
  candidate_user_id UUID,
  employer_user_id UUID,
  company_name VARCHAR(255) NOT NULL,
  hr_contact_name VARCHAR(255),
  hr_contact_phone VARCHAR(30),
  candidate_name VARCHAR(255) NOT NULL,
  candidate_photo_url TEXT,
  job_title VARCHAR(255),
  last_message_preview TEXT,
  last_message_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  unread_by_candidate INTEGER NOT NULL DEFAULT 0,
  unread_by_employer INTEGER NOT NULL DEFAULT 0,
  status VARCHAR(30) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'archived', 'blocked')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_hr_conv_unique_pair
  ON public.hr_conversations (
    candidate_id,
    employer_id,
    COALESCE(job_id, '00000000-0000-0000-0000-000000000000'::uuid)
  );

CREATE INDEX IF NOT EXISTS idx_hr_conv_candidate_last
  ON public.hr_conversations (candidate_id, last_message_at DESC);

CREATE INDEX IF NOT EXISTS idx_hr_conv_employer_last
  ON public.hr_conversations (employer_id, last_message_at DESC);

CREATE TABLE IF NOT EXISTS public.hr_messages (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  conversation_id UUID NOT NULL REFERENCES public.hr_conversations(id) ON DELETE CASCADE,
  sender_user_id UUID NOT NULL,
  sender_role VARCHAR(20) NOT NULL CHECK (sender_role IN ('candidate', 'employer', 'super_admin')),
  sender_name VARCHAR(255),
  body TEXT NOT NULL,
  is_read BOOLEAN NOT NULL DEFAULT false,
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_hr_messages_conv_created
  ON public.hr_messages (conversation_id, created_at ASC);

CREATE OR REPLACE FUNCTION public.touch_hr_conversation_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
BEGIN
  NEW.updated_at := NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_hr_conversations_updated_at ON public.hr_conversations;
CREATE TRIGGER trg_hr_conversations_updated_at
  BEFORE UPDATE ON public.hr_conversations
  FOR EACH ROW EXECUTE FUNCTION public.touch_hr_conversation_updated_at();

ALTER TABLE public.hr_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hr_messages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "hr_conversations_select" ON public.hr_conversations;
CREATE POLICY "hr_conversations_select" ON public.hr_conversations
  FOR SELECT TO authenticated
  USING (
    (candidate_id = public.get_current_candidate_id() AND public.is_paid_candidate())
    OR employer_id = public.get_current_employer_id()
    OR public.is_super_admin()
  );

DROP POLICY IF EXISTS "hr_conversations_insert" ON public.hr_conversations;
CREATE POLICY "hr_conversations_insert" ON public.hr_conversations
  FOR INSERT TO authenticated
  WITH CHECK (
    (candidate_id = public.get_current_candidate_id() AND public.is_paid_candidate())
    OR employer_id = public.get_current_employer_id()
    OR public.is_super_admin()
  );

DROP POLICY IF EXISTS "hr_conversations_update" ON public.hr_conversations;
CREATE POLICY "hr_conversations_update" ON public.hr_conversations
  FOR UPDATE TO authenticated
  USING (
    (candidate_id = public.get_current_candidate_id() AND public.is_paid_candidate())
    OR employer_id = public.get_current_employer_id()
    OR public.is_super_admin()
  )
  WITH CHECK (
    (candidate_id = public.get_current_candidate_id() AND public.is_paid_candidate())
    OR employer_id = public.get_current_employer_id()
    OR public.is_super_admin()
  );

DROP POLICY IF EXISTS "hr_messages_select" ON public.hr_messages;
CREATE POLICY "hr_messages_select" ON public.hr_messages
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.hr_conversations hc
      WHERE hc.id = hr_messages.conversation_id
        AND (
          (hc.candidate_id = public.get_current_candidate_id() AND public.is_paid_candidate())
          OR hc.employer_id = public.get_current_employer_id()
          OR public.is_super_admin()
        )
    )
  );

DROP POLICY IF EXISTS "hr_messages_insert" ON public.hr_messages;
CREATE POLICY "hr_messages_insert" ON public.hr_messages
  FOR INSERT TO authenticated
  WITH CHECK (
    sender_user_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.hr_conversations hc
      WHERE hc.id = hr_messages.conversation_id
        AND (
          (sender_role = 'candidate' AND hc.candidate_id = public.get_current_candidate_id() AND public.is_paid_candidate())
          OR (sender_role = 'employer' AND hc.employer_id = public.get_current_employer_id())
          OR public.is_super_admin()
        )
    )
  );

DROP POLICY IF EXISTS "hr_messages_update" ON public.hr_messages;
CREATE POLICY "hr_messages_update" ON public.hr_messages
  FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.hr_conversations hc
      WHERE hc.id = hr_messages.conversation_id
        AND (
          (hc.candidate_id = public.get_current_candidate_id() AND public.is_paid_candidate())
          OR hc.employer_id = public.get_current_employer_id()
          OR public.is_super_admin()
        )
    )
  );

GRANT SELECT, INSERT, UPDATE ON public.hr_conversations TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.hr_messages TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.hr_conversations TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.hr_messages TO service_role;

-- 6. Strict Storage RLS Policies on student-profiles & candidate-resumes
DROP POLICY IF EXISTS "student_profiles_select_own" ON storage.objects;
CREATE POLICY "student_profiles_select_own" ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'student-profiles'
    AND (
      (storage.foldername(name))[1] = public.get_current_candidate_id()::text
      OR (storage.foldername(name))[1] = auth.uid()::text
      OR public.is_super_admin()
      OR EXISTS (
        SELECT 1 FROM public.hr_conversations hc
        WHERE hc.candidate_id::text = (storage.foldername(name))[1]
          AND hc.employer_id = public.get_current_employer_id()
      )
      OR EXISTS (
        SELECT 1
        FROM public.job_applications ja
        JOIN public.jobs j ON ja.job_id = j.id
        WHERE ja.candidate_id::text = (storage.foldername(name))[1]
          AND j.employer_id = public.get_current_employer_id()
      )
    )
  );

DROP POLICY IF EXISTS "student_profiles_insert_own" ON storage.objects;
CREATE POLICY "student_profiles_insert_own" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'student-profiles'
    AND (
      (storage.foldername(name))[1] = public.get_current_candidate_id()::text
      OR public.is_super_admin()
    )
  );

DROP POLICY IF EXISTS "student_profiles_update_own" ON storage.objects;
CREATE POLICY "student_profiles_update_own" ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id = 'student-profiles'
    AND (
      (storage.foldername(name))[1] = public.get_current_candidate_id()::text
      OR public.is_super_admin()
    )
  )
  WITH CHECK (
    bucket_id = 'student-profiles'
    AND (
      (storage.foldername(name))[1] = public.get_current_candidate_id()::text
      OR public.is_super_admin()
    )
  );

DROP POLICY IF EXISTS "student_profiles_delete_own" ON storage.objects;
CREATE POLICY "student_profiles_delete_own" ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'student-profiles'
    AND (
      (storage.foldername(name))[1] = public.get_current_candidate_id()::text
      OR public.is_super_admin()
    )
  );

DROP POLICY IF EXISTS "candidate_manage_own_resume" ON storage.objects;
DROP POLICY IF EXISTS "candidate_resumes_storage_select" ON storage.objects;
CREATE POLICY "candidate_resumes_storage_select" ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'candidate-resumes'
    AND (
      (storage.foldername(name))[1] = public.get_current_candidate_id()::text
      OR (storage.foldername(name))[1] = auth.uid()::text
      OR public.is_super_admin()
      OR EXISTS (
        SELECT 1
        FROM public.job_applications ja
        JOIN public.jobs j ON ja.job_id = j.id
        WHERE (ja.candidate_id::text = (storage.foldername(name))[1])
          AND j.employer_id = public.get_current_employer_id()
      )
    )
  );

DROP POLICY IF EXISTS "candidate_resumes_storage_insert" ON storage.objects;
CREATE POLICY "candidate_resumes_storage_insert" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'candidate-resumes'
    AND (
      (storage.foldername(name))[1] = public.get_current_candidate_id()::text
      OR (storage.foldername(name))[1] = auth.uid()::text
      OR public.is_super_admin()
    )
  );

DROP POLICY IF EXISTS "candidate_resumes_storage_update" ON storage.objects;
CREATE POLICY "candidate_resumes_storage_update" ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id = 'candidate-resumes'
    AND (
      (storage.foldername(name))[1] = public.get_current_candidate_id()::text
      OR (storage.foldername(name))[1] = auth.uid()::text
      OR public.is_super_admin()
    )
  )
  WITH CHECK (
    bucket_id = 'candidate-resumes'
    AND (
      (storage.foldername(name))[1] = public.get_current_candidate_id()::text
      OR (storage.foldername(name))[1] = auth.uid()::text
      OR public.is_super_admin()
    )
  );

DROP POLICY IF EXISTS "candidate_resumes_storage_delete" ON storage.objects;
CREATE POLICY "candidate_resumes_storage_delete" ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'candidate-resumes'
    AND (
      (storage.foldername(name))[1] = public.get_current_candidate_id()::text
      OR (storage.foldername(name))[1] = auth.uid()::text
      OR public.is_super_admin()
    )
  );

-- 7. Enforce Paid-Candidate Access Gate on raw companies & jobs tables via RLS & Grants
-- Unregistered (anon) and Unpaid candidates CANNOT read restricted company info from PostgREST
REVOKE SELECT ON public.companies FROM anon;
REVOKE SELECT ON public.jobs FROM anon;

DROP POLICY IF EXISTS "public_view_companies" ON public.companies;
DROP POLICY IF EXISTS "paid_candidates_and_owners_view_companies" ON public.companies;
CREATE POLICY "paid_candidates_and_owners_view_companies" ON public.companies
  FOR SELECT TO authenticated
  USING (
    (verification_status::text = 'Verified'::text AND public.is_paid_candidate())
    OR employer_id = public.get_current_employer_id()
    OR public.is_super_admin()
  );

DROP POLICY IF EXISTS "public_can_view_approved_jobs" ON public.jobs;
DROP POLICY IF EXISTS "paid_candidates_and_owners_view_jobs" ON public.jobs;
CREATE POLICY "paid_candidates_and_owners_view_jobs" ON public.jobs
  FOR SELECT TO authenticated
  USING (
    (
      status::text = 'approved'::text
      AND (application_deadline IS NULL OR application_deadline >= CURRENT_DATE)
      AND public.is_paid_candidate()
    )
    OR employer_id = public.get_current_employer_id()
    OR public.is_super_admin()
  );

-- Safe Public RPC returning ONLY allowed fields before payment, and full unlocked fields for Paid/Employer/Admin
CREATE OR REPLACE FUNCTION public.get_masked_public_jobs()
RETURNS TABLE (
  id UUID,
  employer_id UUID,
  company_id UUID,
  company_name TEXT,
  title VARCHAR,
  category VARCHAR,
  description TEXT,
  responsibilities JSONB,
  required_skills JSONB,
  education_requirement VARCHAR,
  experience_min_years INTEGER,
  experience_max_years INTEGER,
  salary_min NUMERIC,
  salary_max NUMERIC,
  salary_type VARCHAR,
  vacancies INTEGER,
  job_type VARCHAR,
  work_mode VARCHAR,
  district TEXT,
  city TEXT,
  address TEXT,
  contact_email TEXT,
  contact_phone TEXT,
  status VARCHAR,
  is_featured BOOLEAN,
  featured_until TIMESTAMPTZ,
  view_count INTEGER,
  application_count INTEGER,
  created_at TIMESTAMPTZ,
  is_restricted_locked BOOLEAN
)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
  WITH caller_access AS (
    SELECT
      (public.is_paid_candidate() OR public.is_super_admin()) AS has_full_access,
      public.get_current_employer_id() AS current_employer_id
  )
  SELECT
    j.id,
    CASE WHEN (ca.has_full_access OR j.employer_id = ca.current_employer_id) THEN j.employer_id ELSE NULL::uuid END AS employer_id,
    CASE WHEN (ca.has_full_access OR j.employer_id = ca.current_employer_id) THEN j.company_id ELSE NULL::uuid END AS company_id,
    CASE WHEN (ca.has_full_access OR j.employer_id = ca.current_employer_id) THEN COALESCE(c.name, 'Verified Employer')::text ELSE 'Verified Maharashtra Employer (Locked)'::text END AS company_name,
    j.title,
    j.category,
    j.description,
    j.responsibilities,
    j.required_skills,
    j.education_requirement,
    j.experience_min_years,
    j.experience_max_years,
    j.salary_min,
    j.salary_max,
    j.salary_type,
    j.vacancies,
    j.job_type,
    j.work_mode,
    CASE WHEN (ca.has_full_access OR j.employer_id = ca.current_employer_id) THEN j.district::text ELSE 'Maharashtra (Locked)'::text END AS district,
    CASE WHEN (ca.has_full_access OR j.employer_id = ca.current_employer_id) THEN j.city::text ELSE NULL::text END AS city,
    CASE WHEN (ca.has_full_access OR j.employer_id = ca.current_employer_id) THEN j.address ELSE NULL::text END AS address,
    CASE WHEN (ca.has_full_access OR j.employer_id = ca.current_employer_id) THEN COALESCE(j.contact_email, c.contact_email)::text ELSE NULL::text END AS contact_email,
    CASE WHEN (ca.has_full_access OR j.employer_id = ca.current_employer_id) THEN COALESCE(j.contact_phone, c.contact_phone)::text ELSE NULL::text END AS contact_phone,
    j.status,
    j.is_featured,
    j.featured_until,
    j.view_count,
    j.application_count,
    j.created_at,
    NOT (ca.has_full_access OR j.employer_id = ca.current_employer_id) AS is_restricted_locked
  FROM public.jobs j
  LEFT JOIN public.companies c ON c.id = j.company_id
  CROSS JOIN caller_access ca
  WHERE j.status::text = 'approved'::text
    AND (j.application_deadline IS NULL OR j.application_deadline >= CURRENT_DATE)
  ORDER BY j.is_featured DESC, j.created_at DESC;
$$;

GRANT EXECUTE ON FUNCTION public.get_masked_public_jobs() TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.get_district_job_counts()
RETURNS TABLE (
  district VARCHAR,
  job_count BIGINT
)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
  SELECT j.district, COUNT(*)::bigint AS job_count
  FROM public.jobs j
  WHERE j.status::text = 'approved'::text
    AND (j.application_deadline IS NULL OR j.application_deadline >= CURRENT_DATE)
  GROUP BY j.district;
$$;

GRANT EXECUTE ON FUNCTION public.get_district_job_counts() TO anon, authenticated;

-- 8. Enable Supabase Realtime for Direct HR Chat and Notifications
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'hr_conversations'
    ) THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.hr_conversations;
    END IF;

    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'hr_messages'
    ) THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.hr_messages;
    END IF;

    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'notifications'
    ) THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;
    END IF;
  END IF;
END;
$$;
