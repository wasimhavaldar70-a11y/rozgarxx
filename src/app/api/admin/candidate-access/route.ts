import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { requireSuperAdmin } from '@/src/lib/adminAuth';
import { getSupabaseAdmin } from '@/src/lib/otpServer';
import { checkRateLimit } from '@/src/lib/rateLimit';
import { safeErrorResponse } from '@/src/lib/safeError';

/**
 * POST /api/admin/candidate-access
 * Allows a verified Super Admin to grant or revoke a student's optional Career Toolkit
 * (₹199 + GST) in PostgreSQL. Job browsing and applying are free regardless.
 */
export async function POST(req: NextRequest) {
  try {
    const rateLimit = await checkRateLimit(req, {
      action: 'admin_candidate_access',
      maxAttempts: 60,
      windowSeconds: 900
    });
    if (!rateLimit.allowed && rateLimit.response) return rateLimit.response;

    const { profile: adminProfile, errorResponse } = await requireSuperAdmin(req);
    if (!adminProfile || errorResponse) return errorResponse!;

    const body = await req.json().catch(() => null);
    const candidateId = typeof body?.candidateId === 'string' ? body.candidateId.trim() : '';
    const grantAccess = typeof body?.registrationFeePaid === 'boolean' ? body.registrationFeePaid : true;

    if (!candidateId) {
      return NextResponse.json({ success: false, error: 'candidateId is required.' }, { status: 400 });
    }

    const supabaseAdmin = getSupabaseAdmin();
    const { data: candidate, error: candError } = await supabaseAdmin
      .from('candidates')
      .select('id, profile_id, full_name, registration_fee_paid')
      .eq('id', candidateId)
      .maybeSingle();

    if (candError || !candidate) {
      return NextResponse.json({ success: false, error: 'Candidate not found.' }, { status: 404 });
    }

    const nowIso = new Date().toISOString();
    const { error: updateErr } = await supabaseAdmin
      .from('candidates')
      .update({
        registration_fee_paid: grantAccess,
        registration_paid_at: grantAccess ? nowIso : null,
        updated_at: nowIso
      })
      .eq('id', candidateId);

    if (updateErr) {
      return safeErrorResponse({
        context: 'admin_candidate_access_update',
        internalError: updateErr,
        userMessage: 'Failed to update candidate Career Toolkit status.',
        status: 500
      });
    }

    if (grantAccess && !candidate.registration_fee_paid && candidate.profile_id) {
      await supabaseAdmin.from('candidate_payments').insert({
        candidate_id: candidate.id,
        user_id: candidate.profile_id,
        amount: 199,
        currency: 'INR',
        payment_purpose: 'candidate_registration',
        payment_gateway: 'admin_verified',
        order_id: `order_adm_${Date.now()}`,
        payment_id: `pay_adm_${crypto.randomBytes(5).toString('hex')}`,
        status: 'paid'
      });
    }

    await supabaseAdmin.from('audit_logs').insert({
      admin_id: adminProfile.id,
      admin_name: adminProfile.full_name || 'Super Administrator',
      action: grantAccess ? 'ADMIN_GRANT_CANDIDATE_ACCESS' : 'ADMIN_REVOKE_CANDIDATE_ACCESS',
      target_type: 'candidate',
      target_id: candidate.id,
      details: `${grantAccess ? 'Granted' : 'Revoked'} student Career Toolkit (₹199 + GST) for ${candidate.full_name}.`
    });

    return NextResponse.json({
      success: true,
      candidateId: candidate.id,
      registrationFeePaid: grantAccess,
      registrationPaidAt: grantAccess ? nowIso : null
    });
  } catch (err: unknown) {
    return safeErrorResponse({
      context: 'admin_candidate_access_unhandled',
      internalError: err,
      userMessage: 'Unexpected error updating candidate access.',
      status: 500
    });
  }
}
