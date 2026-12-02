import { NextRequest, NextResponse } from 'next/server';
import { requireAuthenticatedUser } from '@/src/lib/adminAuth';
import { getSupabaseAdmin } from '@/src/lib/otpServer';
import { checkRateLimit } from '@/src/lib/rateLimit';
import { safeErrorResponse } from '@/src/lib/safeError';
import { ChatStartConversationSchema, validatePayload } from '@/src/lib/validation';
import { formatWhatsAppNumber } from '@/src/lib/pricing';

// Direct HR Chat is free for every registered, non-suspended candidate.
function canUseHrChat(c: any): boolean {
  return Boolean(c) && !c.is_suspended;
}

function mapConversationRow(row: any) {
  const wa = formatWhatsAppNumber(row.hr_contact_phone);
  return {
    id: row.id,
    candidateId: row.candidate_id,
    employerId: row.employer_id,
    companyId: row.company_id,
    jobId: row.job_id || null,
    candidateUserId: row.candidate_user_id || null,
    employerUserId: row.employer_user_id || null,
    companyName: row.company_name,
    hrContactName: row.hr_contact_name || 'HR Representative',
    hrContactPhone: wa.displayPhone || row.hr_contact_phone || null,
    whatsappDigits: wa.isValid ? wa.waDigits : null,
    candidateName: row.candidate_name,
    candidatePhotoUrl: row.candidate_photo_url || null,
    jobTitle: row.job_title || null,
    lastMessagePreview: row.last_message_preview || null,
    lastMessageAt: row.last_message_at,
    unreadByCandidate: Number(row.unread_by_candidate ?? 0),
    unreadByEmployer: Number(row.unread_by_employer ?? 0),
    status: row.status || 'active',
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

/**
 * GET /api/chat/conversations
 * Lists authorized HR conversations for verified paid students or matching employers.
 */
export async function GET(req: NextRequest) {
  try {
    const { user, errorResponse } = await requireAuthenticatedUser(req);
    if (!user || errorResponse) return errorResponse!;

    const supabaseAdmin = getSupabaseAdmin();
    const { data: profile } = await supabaseAdmin
      .from('profiles')
      .select('id, role')
      .eq('id', user.id)
      .maybeSingle();

    const role = profile?.role || 'candidate';

    if (role === 'candidate') {
      const { data: cand } = await supabaseAdmin
        .from('candidates')
        .select('id, registration_fee_paid, registration_expires_at, is_suspended')
        .eq('profile_id', user.id)
        .maybeSingle();

      if (!canUseHrChat(cand)) {
        return NextResponse.json(
          {
            success: false,
            error: 'Your account cannot use HR chat right now. Please complete your candidate profile or contact support.'
          },
          { status: 403 }
        );
      }

      const { data: rows, error } = await supabaseAdmin
        .from('hr_conversations')
        .select('*')
        .eq('candidate_id', cand.id)
        .order('last_message_at', { ascending: false });

      if (error) {
        return safeErrorResponse({
          context: 'chat_conversations_candidate_get',
          internalError: error,
          userMessage: 'Failed to load HR conversations.',
          status: 500
        });
      }

      const conversations = (rows || []).map(mapConversationRow);
      const totalUnread = conversations.reduce((acc, c) => acc + c.unreadByCandidate, 0);
      return NextResponse.json({ success: true, role: 'candidate', totalUnread, conversations });
    }

    if (role === 'employer') {
      const { data: emp } = await supabaseAdmin
        .from('employers')
        .select('id')
        .eq('profile_id', user.id)
        .maybeSingle();

      if (!emp) {
        return NextResponse.json({ success: true, role: 'employer', totalUnread: 0, conversations: [] });
      }

      const { data: rows, error } = await supabaseAdmin
        .from('hr_conversations')
        .select('*')
        .eq('employer_id', emp.id)
        .order('last_message_at', { ascending: false });

      if (error) {
        return safeErrorResponse({
          context: 'chat_conversations_employer_get',
          internalError: error,
          userMessage: 'Failed to load candidate messages.',
          status: 500
        });
      }

      const conversations = (rows || []).map(mapConversationRow);
      const totalUnread = conversations.reduce((acc, c) => acc + c.unreadByEmployer, 0);
      return NextResponse.json({ success: true, role: 'employer', totalUnread, conversations });
    }

    if (role === 'super_admin') {
      const { data: rows } = await supabaseAdmin
        .from('hr_conversations')
        .select('*')
        .order('last_message_at', { ascending: false })
        .limit(100);
      const conversations = (rows || []).map(mapConversationRow);
      return NextResponse.json({ success: true, role: 'super_admin', totalUnread: 0, conversations });
    }

    return NextResponse.json({ success: false, error: 'Unauthorized role.' }, { status: 403 });
  } catch (err: unknown) {
    return safeErrorResponse({
      context: 'chat_conversations_get',
      internalError: err,
      userMessage: 'Unable to fetch HR conversations.',
      status: 500
    });
  }
}

/**
 * POST /api/chat/conversations
 * Initiates or retrieves an existing direct chat thread between a paid candidate and employer HR.
 */
export async function POST(req: NextRequest) {
  try {
    const rateLimit = await checkRateLimit(req, {
      action: 'chat_start_conversation',
      maxAttempts: 30,
      windowSeconds: 900
    });
    if (!rateLimit.allowed && rateLimit.response) return rateLimit.response;

    const { user, errorResponse } = await requireAuthenticatedUser(req);
    if (!user || errorResponse) return errorResponse!;

    let rawBody: unknown;
    try {
      rawBody = await req.json();
    } catch {
      return NextResponse.json({ success: false, error: 'Invalid JSON request body.' }, { status: 400 });
    }

    const validation = validatePayload(ChatStartConversationSchema, rawBody);
    if (!validation.success) return validation.response;
    const { jobId, companyId } = validation.data;

    const supabaseAdmin = getSupabaseAdmin();

    // Any registered, non-suspended candidate can start a free HR chat
    const { data: cand } = await supabaseAdmin
      .from('candidates')
      .select('id, profile_id, full_name, profile_photo_url, registration_fee_paid, registration_expires_at, is_suspended')
      .eq('profile_id', user.id)
      .maybeSingle();

    if (!canUseHrChat(cand)) {
      return NextResponse.json(
        {
          success: false,
          error: 'Your account cannot use HR chat right now. Please complete your candidate profile or contact support.'
        },
        { status: 403 }
      );
    }

    let resolvedCompanyId = companyId || null;
    let resolvedEmployerId: string | null = null;
    let resolvedJobId: string | null = jobId || null;
    let resolvedJobTitle: string | null = null;
    let resolvedPhone: string | null = null;
    let hidePhone = false;

    if (jobId) {
      const { data: jobRow } = await supabaseAdmin
        .from('jobs')
        .select('*')
        .eq('id', jobId)
        .maybeSingle();

      if (!jobRow) {
        return NextResponse.json({ success: false, error: 'Selected job posting not found.' }, { status: 404 });
      }
      resolvedJobId = jobRow.id;
      resolvedJobTitle = jobRow.title;
      resolvedCompanyId = jobRow.company_id;
      resolvedEmployerId = jobRow.employer_id;
      // Respect the employer's per-job choice to hide phone / WhatsApp (chat only)
      hidePhone = (jobRow as any).show_contact_number === false;
      resolvedPhone = hidePhone ? null : jobRow.contact_phone || null;
    }

    if (!resolvedCompanyId) {
      return NextResponse.json({ success: false, error: 'Employer company record not found.' }, { status: 404 });
    }

    const { data: companyRow } = await supabaseAdmin
      .from('companies')
      .select('id, employer_id, name, contact_phone')
      .eq('id', resolvedCompanyId)
      .maybeSingle();

    if (!companyRow) {
      return NextResponse.json({ success: false, error: 'Company not found.' }, { status: 404 });
    }

    resolvedEmployerId = resolvedEmployerId || companyRow.employer_id;
    resolvedPhone = hidePhone ? null : resolvedPhone || companyRow.contact_phone || null;

    const { data: employerRow } = resolvedEmployerId
      ? await supabaseAdmin
          .from('employers')
          .select('id, profile_id, contact_person, mobile')
          .eq('id', resolvedEmployerId)
          .maybeSingle()
      : { data: null };

    if (!employerRow) {
      return NextResponse.json({ success: false, error: 'Employer HR representative unavailable.' }, { status: 404 });
    }

    // Check existing conversation for same candidate + employer + job (or general inquiry)
    let existingQuery = supabaseAdmin
      .from('hr_conversations')
      .select('*')
      .eq('candidate_id', cand.id)
      .eq('employer_id', employerRow.id);

    existingQuery = resolvedJobId
      ? existingQuery.eq('job_id', resolvedJobId)
      : existingQuery.is('job_id', null);

    const { data: existingConv } = await existingQuery.maybeSingle();
    if (existingConv) {
      return NextResponse.json({
        success: true,
        created: false,
        conversation: mapConversationRow(existingConv)
      });
    }

    const nowIso = new Date().toISOString();
    const { data: insertedConv, error: insertErr } = await supabaseAdmin
      .from('hr_conversations')
      .insert({
        candidate_id: cand.id,
        employer_id: employerRow.id,
        company_id: companyRow.id,
        job_id: resolvedJobId,
        candidate_user_id: user.id,
        employer_user_id: employerRow.profile_id || null,
        company_name: companyRow.name,
        hr_contact_name: employerRow.contact_person || 'HR Manager',
        hr_contact_phone: hidePhone ? null : resolvedPhone || employerRow.mobile || null,
        candidate_name: cand.full_name,
        candidate_photo_url: cand.profile_photo_url || null,
        job_title: resolvedJobTitle,
        last_message_preview: 'Conversation started',
        last_message_at: nowIso,
        unread_by_candidate: 0,
        unread_by_employer: 0,
        status: 'active'
      })
      .select('*')
      .single();

    if (insertErr || !insertedConv) {
      return safeErrorResponse({
        context: 'chat_conversations_create',
        internalError: insertErr,
        userMessage: 'Failed to open direct HR conversation.',
        status: 500
      });
    }

    return NextResponse.json({
      success: true,
      created: true,
      conversation: mapConversationRow(insertedConv)
    });
  } catch (err: unknown) {
    return safeErrorResponse({
      context: 'chat_conversations_post',
      internalError: err,
      userMessage: 'Unable to initiate HR chat.',
      status: 500
    });
  }
}
