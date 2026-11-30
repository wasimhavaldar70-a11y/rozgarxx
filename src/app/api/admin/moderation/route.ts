import { NextRequest, NextResponse } from 'next/server';
import { requireSuperAdmin } from '@/src/lib/adminAuth';
import { getSupabaseAdmin } from '@/src/lib/otpServer';
import { checkRateLimit } from '@/src/lib/rateLimit';
import { safeErrorResponse } from '@/src/lib/safeError';

/**
 * POST /api/admin/moderation
 * Allows verified Super Admin to approve/reject jobs or verify/reject company KYC in PostgreSQL.
 */
export async function POST(req: NextRequest) {
  try {
    const rateLimit = await checkRateLimit(req, {
      action: 'admin_moderation',
      maxAttempts: 100,
      windowSeconds: 900
    });
    if (!rateLimit.allowed && rateLimit.response) return rateLimit.response;

    const { profile: adminProfile, errorResponse } = await requireSuperAdmin(req);
    if (!adminProfile || errorResponse) return errorResponse!;

    const body = await req.json().catch(() => null);
    const entityType = body?.entityType;
    const entityId = typeof body?.entityId === 'string' ? body.entityId.trim() : '';
    const status = typeof body?.status === 'string' ? body.status.trim() : '';
    const reason = typeof body?.reason === 'string' ? body.reason.trim() : '';

    if (!entityId) {
      return NextResponse.json({ success: false, error: 'entityId is required.' }, { status: 400 });
    }

    const supabaseAdmin = getSupabaseAdmin();

    if (entityType === 'job') {
      if (status !== 'approved' && status !== 'rejected') {
        return NextResponse.json({ success: false, error: 'Invalid job moderation status.' }, { status: 400 });
      }
      const { error } = await supabaseAdmin
        .from('jobs')
        .update({
          status,
          rejection_reason: status === 'rejected' ? reason || 'Rejected by administrator' : null,
          updated_at: new Date().toISOString()
        })
        .eq('id', entityId);

      if (error) {
        return safeErrorResponse({
          context: 'admin_moderate_job',
          internalError: error,
          userMessage: 'Failed to update job moderation status.',
          status: 500
        });
      }

      await supabaseAdmin.from('audit_logs').insert({
        admin_id: adminProfile.id,
        admin_name: adminProfile.full_name || 'Super Administrator',
        action: status === 'approved' ? 'ADMIN_APPROVE_JOB' : 'ADMIN_REJECT_JOB',
        target_type: 'job',
        target_id: entityId,
        details: `Updated job status to ${status}${reason ? `: ${reason}` : ''}`
      });

      return NextResponse.json({ success: true, entityId, status });
    }

    if (entityType === 'company') {
      if (status !== 'Verified' && status !== 'Rejected') {
        return NextResponse.json({ success: false, error: 'Invalid company verification status.' }, { status: 400 });
      }
      const { error } = await supabaseAdmin
        .from('companies')
        .update({
          verification_status: status,
          verification_notes: reason || `Reviewed by Super Admin (${status})`,
          updated_at: new Date().toISOString()
        })
        .eq('id', entityId);

      if (error) {
        return safeErrorResponse({
          context: 'admin_moderate_company',
          internalError: error,
          userMessage: 'Failed to update company verification status.',
          status: 500
        });
      }

      await supabaseAdmin.from('audit_logs').insert({
        admin_id: adminProfile.id,
        admin_name: adminProfile.full_name || 'Super Administrator',
        action: status === 'Verified' ? 'ADMIN_VERIFY_COMPANY' : 'ADMIN_REJECT_COMPANY',
        target_type: 'company',
        target_id: entityId,
        details: `Updated company KYC status to ${status}`
      });

      return NextResponse.json({ success: true, entityId, status });
    }

    return NextResponse.json({ success: false, error: 'Invalid entityType.' }, { status: 400 });
  } catch (err: unknown) {
    return safeErrorResponse({
      context: 'admin_moderation_unhandled',
      internalError: err,
      userMessage: 'Unexpected moderation error.',
      status: 500
    });
  }
}
