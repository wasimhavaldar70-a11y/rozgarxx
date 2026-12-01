import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseAdmin, sha256 } from '@/src/lib/otpServer';
import { checkRateLimit } from '@/src/lib/rateLimit';
import { safeErrorResponse } from '@/src/lib/safeError';

async function authenticateRequest(req: NextRequest) {
  const authHeader = req.headers.get('authorization') || '';
  const token = authHeader.toLowerCase().startsWith('bearer ')
    ? authHeader.slice(7).trim()
    : '';

  if (!token) {
    return { user: null, errorResponse: NextResponse.json({ success: false, error: 'Authentication required.' }, { status: 401 }) };
  }

  const supabaseAdmin = getSupabaseAdmin();
  const { data: userData, error: authError } = await supabaseAdmin.auth.getUser(token);
  if (authError || !userData?.user) {
    return { user: null, errorResponse: NextResponse.json({ success: false, error: 'Invalid or expired session.' }, { status: 401 }) };
  }

  return { user: userData.user, errorResponse: null };
}

/**
 * GET /api/account
 * Exports authenticated user's personal data stored in PostgreSQL (DPDP Act s.11).
 */
export async function GET(req: NextRequest) {
  try {
    const rateLimit = await checkRateLimit(req, {
      action: 'account_export',
      maxAttempts: 20,
      windowSeconds: 900
    });
    if (!rateLimit.allowed && rateLimit.response) {
      return rateLimit.response;
    }

    const { user, errorResponse } = await authenticateRequest(req);
    if (!user || errorResponse) return errorResponse!;

    const supabaseAdmin = getSupabaseAdmin();
    const { data: profile } = await supabaseAdmin
      .from('profiles')
      .select('id, email, mobile, role, phone_verified, created_at')
      .eq('id', user.id)
      .maybeSingle();

    const { data: candidate } = await supabaseAdmin
      .from('candidates')
      .select('*')
      .eq('profile_id', user.id)
      .maybeSingle();

    const { data: employer } = await supabaseAdmin
      .from('employers')
      .select('*')
      .eq('profile_id', user.id)
      .maybeSingle();

    const { data: applications } = candidate?.id
      ? await supabaseAdmin.from('job_applications').select('*').eq('candidate_id', candidate.id)
      : { data: [] };

    const { data: grievances } = await supabaseAdmin
      .from('grievance_requests')
      .select('id, ticket_id, category, subject, status, created_at')
      .eq('user_id', user.id);

    const { data: legalAcceptances } = await supabaseAdmin
      .from('legal_acceptances')
      .select('id, role, policy_version, accepted_terms, accepted_privacy, accepted_refund_policy, accepted_non_guarantee, accepted_at')
      .eq('user_id', user.id);

    return NextResponse.json({
      success: true,
      exportedAt: new Date().toISOString(),
      account: {
        id: user.id,
        email: user.email,
        createdAt: user.created_at
      },
      profile: profile || null,
      candidate: candidate || null,
      employer: employer || null,
      applications: applications || [],
      grievances: grievances || [],
      legalAcceptances: legalAcceptances || []
    });
  } catch (err: unknown) {
    return safeErrorResponse({
      context: 'account_export',
      internalError: err,
      userMessage: 'Failed to export account data.',
      status: 500
    });
  }
}

/**
 * DELETE /api/account
 * Permanently erases user's Supabase Auth account, storage files, and DB records (DPDP Act s.12).
 */
export async function DELETE(req: NextRequest) {
  try {
    const rateLimit = await checkRateLimit(req, {
      action: 'account_delete',
      maxAttempts: 10,
      windowSeconds: 900
    });
    if (!rateLimit.allowed && rateLimit.response) {
      return rateLimit.response;
    }

    const { user, errorResponse } = await authenticateRequest(req);
    if (!user || errorResponse) return errorResponse!;

    const supabaseAdmin = getSupabaseAdmin();
    const { data: profile } = await supabaseAdmin
      .from('profiles')
      .select('id, role')
      .eq('id', user.id)
      .maybeSingle();

    if (profile?.role === 'super_admin') {
      return NextResponse.json(
        { success: false, error: 'Super Administrator accounts cannot be self-deleted via API.' },
        { status: 403 }
      );
    }

    // 1. Delete user files from storage buckets under folder `${user.id}`
    const buckets = ['candidate-resumes', 'employer-documents', 'avatars', 'company-logos'];
    for (const bucket of buckets) {
      const { data: files } = await supabaseAdmin.storage.from(bucket).list(user.id, { limit: 100 });
      if (files && files.length > 0) {
        const paths = files.map(f => `${user.id}/${f.name}`);
        await supabaseAdmin.storage.from(bucket).remove(paths);
      }
    }

    // 2. Delete relational records (tables without ON DELETE CASCADE on user_id)
    await supabaseAdmin.from('notifications').delete().eq('user_id', user.id);
    await supabaseAdmin.from('grievance_requests').delete().eq('user_id', user.id);
    await supabaseAdmin.from('legal_acceptances').delete().eq('user_id', user.id);
    await supabaseAdmin.from('candidate_payments').delete().eq('user_id', user.id);
    await supabaseAdmin.from('support_tickets').delete().eq('user_id', user.id);

    const { data: candidate } = await supabaseAdmin
      .from('candidates')
      .select('id')
      .eq('profile_id', user.id)
      .maybeSingle();

    if (candidate?.id) {
      const { data: studentPhotoFiles } = await supabaseAdmin.storage
        .from('student-profiles')
        .list(candidate.id, { limit: 50 });
      if (studentPhotoFiles && studentPhotoFiles.length > 0) {
        await supabaseAdmin.storage
          .from('student-profiles')
          .remove(studentPhotoFiles.map((f) => `${candidate.id}/${f.name}`));
      }
      const { data: candidateResumeFiles } = await supabaseAdmin.storage
        .from('candidate-resumes')
        .list(candidate.id, { limit: 50 });
      if (candidateResumeFiles && candidateResumeFiles.length > 0) {
        await supabaseAdmin.storage
          .from('candidate-resumes')
          .remove(candidateResumeFiles.map((f) => `${candidate.id}/${f.name}`));
      }
      await supabaseAdmin.from('hr_conversations').delete().eq('candidate_id', candidate.id);
      await supabaseAdmin.from('job_applications').delete().eq('candidate_id', candidate.id);
      await supabaseAdmin.from('candidate_resumes').delete().eq('candidate_id', candidate.id);
      await supabaseAdmin.from('candidates').delete().eq('id', candidate.id);
    }

    const { data: employer } = await supabaseAdmin
      .from('employers')
      .select('id')
      .eq('profile_id', user.id)
      .maybeSingle();

    if (employer?.id) {
      await supabaseAdmin.from('jobs').delete().eq('employer_id', employer.id);
      await supabaseAdmin.from('companies').delete().eq('employer_id', employer.id);
      await supabaseAdmin.from('employers').delete().eq('id', employer.id);
    }

    await supabaseAdmin.from('profiles').delete().eq('id', user.id);

    // 3. Permanently remove Supabase Auth user
    const { error: deleteUserError } = await supabaseAdmin.auth.admin.deleteUser(user.id);
    if (deleteUserError) {
      return safeErrorResponse({
        context: 'account_auth_delete',
        internalError: deleteUserError,
        userMessage: 'Unable to complete account deletion. Please contact Grievance Support.',
        status: 500
      });
    }

    // 4. Write anonymized DPDP erasure audit event
    await supabaseAdmin.from('audit_logs').insert({
      admin_id: null,
      admin_name: 'Self-Service DPDP',
      action: 'DPDP_ACCOUNT_ERASURE',
      target_type: 'user',
      target_id: sha256(user.id).slice(0, 16),
      details: 'User initiated permanent account, database, and storage erasure under DPDP Act s.12.'
    });

    const response = NextResponse.json({
      success: true,
      message: 'Your account and associated personal data have been permanently deleted.'
    });

    response.cookies.set({
      name: 'mahajobs_admin_token',
      value: '',
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 0
    });

    return response;
  } catch (err: unknown) {
    return safeErrorResponse({
      context: 'account_delete_unhandled',
      internalError: err,
      userMessage: 'Failed to delete your account at this moment.',
      status: 500
    });
  }
}
