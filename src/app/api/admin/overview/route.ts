import { NextRequest, NextResponse } from 'next/server';
import { requireSuperAdmin } from '@/src/lib/adminAuth';
import { getSupabaseAdmin } from '@/src/lib/otpServer';
import { checkRateLimit } from '@/src/lib/rateLimit';
import { safeErrorResponse } from '@/src/lib/safeError';

/**
 * GET /api/admin/overview
 * Returns authoritative PostgreSQL platform overview data strictly for Super Admins.
 */
export async function GET(req: NextRequest) {
  try {
    const rateLimit = await checkRateLimit(req, {
      action: 'admin_overview_fetch',
      maxAttempts: 60,
      windowSeconds: 900
    });
    if (!rateLimit.allowed && rateLimit.response) return rateLimit.response;

    const { errorResponse } = await requireSuperAdmin(req);
    if (errorResponse) return errorResponse;

    const supabaseAdmin = getSupabaseAdmin();

    const [candidatesRes, companiesRes, jobsRes, candPaymentsRes, empPaymentsRes, auditRes] =
      await Promise.all([
        supabaseAdmin
          .from('candidates')
          .select('id, profile_id, full_name, email, mobile, district, city, is_discoverable, registration_fee_paid, registration_fee_amount, registration_paid_at, created_at')
          .order('created_at', { ascending: false })
          .limit(200),
        supabaseAdmin
          .from('companies')
          .select('id, employer_id, name, industry, district, city, contact_email, contact_phone, verification_status, verification_notes, created_at')
          .order('created_at', { ascending: false })
          .limit(200),
        supabaseAdmin
          .from('jobs')
          .select('id, employer_id, company_id, title, category, salary_min, salary_max, salary_type, district, city, job_type, work_mode, status, is_featured, application_count, created_at, companies(name, verification_status)')
          .order('created_at', { ascending: false })
          .limit(200),
        supabaseAdmin
          .from('candidate_payments')
          .select('id, candidate_id, user_id, amount, currency, payment_purpose, payment_gateway, order_id, payment_id, status, created_at')
          .order('created_at', { ascending: false })
          .limit(200),
        supabaseAdmin
          .from('payments')
          .select('id, employer_id, amount, currency, order_id, payment_id, status, payment_method, created_at')
          .order('created_at', { ascending: false })
          .limit(200),
        supabaseAdmin
          .from('audit_logs')
          .select('id, admin_name, action, target_type, target_id, details, timestamp')
          .order('timestamp', { ascending: false })
          .limit(100)
      ]);

    if (candidatesRes.error || companiesRes.error || jobsRes.error) {
      return safeErrorResponse({
        context: 'admin_overview_queries',
        internalError: candidatesRes.error || companiesRes.error || jobsRes.error,
        userMessage: 'Unable to fetch administrator overview metrics.',
        status: 500
      });
    }

    return NextResponse.json({
      success: true,
      candidates: candidatesRes.data || [],
      companies: companiesRes.data || [],
      jobs: jobsRes.data || [],
      candidatePayments: candPaymentsRes.data || [],
      employerPayments: empPaymentsRes.data || [],
      auditLogs: auditRes.data || []
    });
  } catch (err: unknown) {
    return safeErrorResponse({
      context: 'admin_overview_unhandled',
      internalError: err,
      userMessage: 'Failed to load administrator overview.',
      status: 500
    });
  }
}
