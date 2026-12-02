import { NextRequest, NextResponse } from 'next/server';
import { requireAuthenticatedUser } from '@/src/lib/adminAuth';
import { getSupabaseAdmin } from '@/src/lib/otpServer';
import { checkRateLimit } from '@/src/lib/rateLimit';
import { safeErrorResponse } from '@/src/lib/safeError';
import { ChatSendMessageSchema, validatePayload } from '@/src/lib/validation';

// Direct HR Chat is free for every registered, non-suspended candidate.
function canUseHrChat(c: any): boolean {
  return Boolean(c) && !c.is_suspended;
}

function mapMessageRow(row: any) {
  return {
    id: row.id,
    conversationId: row.conversation_id,
    senderUserId: row.sender_user_id,
    senderRole: row.sender_role,
    senderName: row.sender_name || null,
    body: row.body,
    isRead: Boolean(row.is_read),
    readAt: row.read_at || null,
    createdAt: row.created_at
  };
}

async function authorizeConversationParticipant(userId: string, conversationId: string) {
  const supabaseAdmin = getSupabaseAdmin();
  const [{ data: profile }, { data: conv }, { data: cand }, { data: emp }] = await Promise.all([
    supabaseAdmin.from('profiles').select('id, role, full_name').eq('id', userId).maybeSingle(),
    supabaseAdmin.from('hr_conversations').select('*').eq('id', conversationId).maybeSingle(),
    supabaseAdmin
      .from('candidates')
      .select('id, full_name, registration_fee_paid, registration_expires_at, is_suspended')
      .eq('profile_id', userId)
      .maybeSingle(),
    supabaseAdmin.from('employers').select('id, contact_person').eq('profile_id', userId).maybeSingle()
  ]);

  if (!conv) {
    return {
      authorized: false,
      status: 404,
      error: 'Conversation not found.'
    };
  }

  const isSuperAdmin = profile?.role === 'super_admin';
  const isOwnerCandidate = Boolean(
    cand && conv.candidate_id === cand.id && canUseHrChat(cand)
  );
  const isOwnerEmployer = Boolean(emp && conv.employer_id === emp.id);

  if (cand && conv.candidate_id === cand.id && !canUseHrChat(cand)) {
    return {
      authorized: false,
      status: 403,
            error: 'Your account cannot use HR chat right now. Please complete your candidate profile or contact support.'
    };
  }

  if (!isOwnerCandidate && !isOwnerEmployer && !isSuperAdmin) {
    return {
      authorized: false,
      status: 403,
      error: 'You are not authorized to access this HR conversation.'
    };
  }

  const actorRole: 'candidate' | 'employer' | 'super_admin' = isOwnerEmployer
    ? 'employer'
    : isOwnerCandidate
      ? 'candidate'
      : 'super_admin';

  const actorName =
    actorRole === 'employer'
      ? emp?.contact_person || conv.hr_contact_name || 'HR Manager'
      : actorRole === 'candidate'
        ? cand?.full_name || conv.candidate_name || 'Candidate'
        : profile?.full_name || 'Admin';

  return {
    authorized: true,
    conv,
    actorRole,
    actorName
  };
}

/**
 * GET /api/chat/messages?conversationId=<uuid>
 * Loads conversation messages and marks counterpart messages as read.
 */
export async function GET(req: NextRequest) {
  try {
    const { user, errorResponse } = await requireAuthenticatedUser(req);
    if (!user || errorResponse) return errorResponse!;

    const conversationId = req.nextUrl.searchParams.get('conversationId')?.trim() || '';
    if (!conversationId) {
      return NextResponse.json({ success: false, error: 'conversationId is required.' }, { status: 400 });
    }

    const authz = await authorizeConversationParticipant(user.id, conversationId);
    if (!authz.authorized || !authz.conv) {
      return NextResponse.json(
        {
          success: false,
          paymentRequired: Boolean((authz as any).paymentRequired),
          error: authz.error || 'Access denied.'
        },
        { status: authz.status || 403 }
      );
    }

    const supabaseAdmin = getSupabaseAdmin();
    const { data: rows, error } = await supabaseAdmin
      .from('hr_messages')
      .select('*')
      .eq('conversation_id', conversationId)
      .order('created_at', { ascending: true });

    if (error) {
      return safeErrorResponse({
        context: 'chat_messages_get',
        internalError: error,
        userMessage: 'Failed to load messages.',
        status: 500
      });
    }

    const nowIso = new Date().toISOString();
    // Mark incoming unread messages as read for this viewer
    if (authz.actorRole === 'candidate' || authz.actorRole === 'employer') {
      await supabaseAdmin
        .from('hr_messages')
        .update({ is_read: true, read_at: nowIso })
        .eq('conversation_id', conversationId)
        .neq('sender_user_id', user.id)
        .eq('is_read', false);

      await supabaseAdmin
        .from('hr_conversations')
        .update(
          authz.actorRole === 'candidate'
            ? { unread_by_candidate: 0 }
            : { unread_by_employer: 0 }
        )
        .eq('id', conversationId);
    }

    return NextResponse.json({
      success: true,
      messages: (rows || []).map(mapMessageRow)
    });
  } catch (err: unknown) {
    return safeErrorResponse({
      context: 'chat_messages_get_unhandled',
      internalError: err,
      userMessage: 'Unable to fetch messages.',
      status: 500
    });
  }
}

/**
 * POST /api/chat/messages
 * Sends a message inside an authorized HR conversation and triggers a recipient notification.
 */
export async function POST(req: NextRequest) {
  try {
    const rateLimit = await checkRateLimit(req, {
      action: 'chat_send_message',
      maxAttempts: 60,
      windowSeconds: 300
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

    const validation = validatePayload(ChatSendMessageSchema, rawBody);
    if (!validation.success) return validation.response;
    const { conversationId, body } = validation.data;

    const authz = await authorizeConversationParticipant(user.id, conversationId);
    if (!authz.authorized || !authz.conv) {
      return NextResponse.json(
        {
          success: false,
          paymentRequired: Boolean((authz as any).paymentRequired),
          error: authz.error || 'Access denied.'
        },
        { status: authz.status || 403 }
      );
    }

    const supabaseAdmin = getSupabaseAdmin();
    const nowIso = new Date().toISOString();

    const { data: insertedMsg, error: msgErr } = await supabaseAdmin
      .from('hr_messages')
      .insert({
        conversation_id: conversationId,
        sender_user_id: user.id,
        sender_role: authz.actorRole,
        sender_name: authz.actorName,
        body,
        is_read: false,
        created_at: nowIso
      })
      .select('*')
      .single();

    if (msgErr || !insertedMsg) {
      return safeErrorResponse({
        context: 'chat_messages_insert',
        internalError: msgErr,
        userMessage: 'Failed to send message.',
        status: 500
      });
    }

    const preview = body.length > 100 ? `${body.slice(0, 97)}...` : body;
    const convUpdate =
      authz.actorRole === 'candidate'
        ? {
            last_message_preview: preview,
            last_message_at: nowIso,
            unread_by_employer: Number(authz.conv.unread_by_employer ?? 0) + 1
          }
        : {
            last_message_preview: preview,
            last_message_at: nowIso,
            unread_by_candidate: Number(authz.conv.unread_by_candidate ?? 0) + 1
          };

    await supabaseAdmin.from('hr_conversations').update(convUpdate).eq('id', conversationId);

    // Notify counterpart
    const recipientUserId =
      authz.actorRole === 'candidate' ? authz.conv.employer_user_id : authz.conv.candidate_user_id;
    const recipientRole = authz.actorRole === 'candidate' ? 'employer' : 'candidate';
    if (recipientUserId) {
      await supabaseAdmin.from('notifications').insert({
        user_id: recipientUserId,
        role: recipientRole,
        title:
          authz.actorRole === 'candidate'
            ? `New message from ${authz.actorName}`
            : `HR Reply from ${authz.conv.company_name}`,
        message: preview,
        type: 'info',
        link: authz.actorRole === 'candidate' ? '/employer/dashboard' : '/candidate/dashboard'
      });
    }

    return NextResponse.json({
      success: true,
      message: mapMessageRow(insertedMsg)
    });
  } catch (err: unknown) {
    return safeErrorResponse({
      context: 'chat_messages_post',
      internalError: err,
      userMessage: 'Failed to send message.',
      status: 500
    });
  }
}
