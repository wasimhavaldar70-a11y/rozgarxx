-- ============================================================================
-- ROZGARX: FREE DIRECT HR CHAT + PER-JOB CALL/WHATSAPP TOGGLE
-- PostgreSQL Migration: 012_free_hr_chat_and_job_contact_toggle.sql
--
-- Product change (Dec 2026):
--   * "Chat with HR" is now the primary, FREE way for any registered,
--     non-suspended candidate to contact an employer. It is no longer part of
--     the optional ₹199 Career Toolkit.
--   * Employers choose per job whether candidates also see their phone /
--     WhatsApp number (jobs.show_contact_number, default true so existing jobs
--     behave as before).
-- Requires migration 011 (public.is_active_registered_user()).
-- ============================================================================

-- 1. Per-job contact visibility
ALTER TABLE public.jobs
  ADD COLUMN IF NOT EXISTS show_contact_number BOOLEAN NOT NULL DEFAULT TRUE;

COMMENT ON COLUMN public.jobs.show_contact_number IS
  'When false, candidates only see the in-app Chat with HR option; phone and WhatsApp are hidden.';

-- 2. HR conversations: any active registered candidate (no payment)
DROP POLICY IF EXISTS "hr_conversations_select" ON public.hr_conversations;
CREATE POLICY "hr_conversations_select" ON public.hr_conversations
  FOR SELECT TO authenticated
  USING (
    (candidate_id = public.get_current_candidate_id() AND public.is_active_registered_user())
    OR employer_id = public.get_current_employer_id()
    OR public.is_super_admin()
  );

DROP POLICY IF EXISTS "hr_conversations_insert" ON public.hr_conversations;
CREATE POLICY "hr_conversations_insert" ON public.hr_conversations
  FOR INSERT TO authenticated
  WITH CHECK (
    (candidate_id = public.get_current_candidate_id() AND public.is_active_registered_user())
    OR employer_id = public.get_current_employer_id()
    OR public.is_super_admin()
  );

DROP POLICY IF EXISTS "hr_conversations_update" ON public.hr_conversations;
CREATE POLICY "hr_conversations_update" ON public.hr_conversations
  FOR UPDATE TO authenticated
  USING (
    (candidate_id = public.get_current_candidate_id() AND public.is_active_registered_user())
    OR employer_id = public.get_current_employer_id()
    OR public.is_super_admin()
  )
  WITH CHECK (
    (candidate_id = public.get_current_candidate_id() AND public.is_active_registered_user())
    OR employer_id = public.get_current_employer_id()
    OR public.is_super_admin()
  );

-- 3. HR messages
DROP POLICY IF EXISTS "hr_messages_select" ON public.hr_messages;
CREATE POLICY "hr_messages_select" ON public.hr_messages
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.hr_conversations hc
      WHERE hc.id = hr_messages.conversation_id
        AND (
          (hc.candidate_id = public.get_current_candidate_id() AND public.is_active_registered_user())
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
          (sender_role = 'candidate' AND hc.candidate_id = public.get_current_candidate_id() AND public.is_active_registered_user())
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
          (hc.candidate_id = public.get_current_candidate_id() AND public.is_active_registered_user())
          OR hc.employer_id = public.get_current_employer_id()
          OR public.is_super_admin()
        )
    )
  );
