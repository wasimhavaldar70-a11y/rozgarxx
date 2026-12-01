import { NextRequest, NextResponse } from 'next/server';
import { requireAuthenticatedUser } from '@/src/lib/adminAuth';
import { getSupabaseAdmin } from '@/src/lib/otpServer';
import { checkRateLimit } from '@/src/lib/rateLimit';
import { safeErrorResponse } from '@/src/lib/safeError';
import { ApplyJobSchema, validatePayload } from '@/src/lib/validation';
import { extractClientIp } from '@/src/lib/legalCompliance';
import { sendAndLogJobApplicationConfirmationEmail } from '@/src/lib/emailService';

/**
 * POST /api/jobs/apply
 * Server-verified Job Application endpoint:
 * 1. Confirms active, unexpired candidate Annual Platform Access Pass
 * 2. Confirms job is approved and has not auto-expired (> 30 days / past deadline)
 * 3. Inserts application + logs consent/delivery audit trail + dispatches confirmation email receipt
 */
export async function POST(req: NextRequest) {
  try {
    const rateLimit = await checkRateLimit(req, {
      action: 'candidate_apply_job',
      maxAttempts: 30,
      windowSeconds: 900
    });
    if (!rateLimit.allowed && rateLimit.response) return rateLimit.response;

    const { user, errorResponse } = await requireAuthenticatedUser(req);
    if (!user || errorResponse) return errorResponse!;

    const rawBody = await req.json().catch(() => null);
    const validation = validatePayload(ApplyJobSchema, rawBody);
    if (!validation.success) return validation.response;

    const { jobId, coverMessage, resumeFileName } = validation.data;
    const supabaseAdmin = getSupabaseAdmin();

    const { data: candidate } = await supabaseAdmin
      .from('candidates')
      .select('id, full_name, email, registration_fee_paid, registration_expires_at, is_suspended, resume_url, resume_file_name')
      .eq('profile_id', user.id)
      .maybeSingle();

    if (!candidate) {
      return NextResponse.json(
        { success: false, error: 'Only registered students can submit job applications.' },
        { status: 403 }
      );
    }

    const passExpired =
      candidate.registration_expires_at && new Date(candidate.registration_expires_at).getTime() <= Date.now();

    if (!candidate.registration_fee_paid || candidate.is_suspended || passExpired) {
      return NextResponse.json(
        {
          success: false,
          paymentRequired: true,
          error:
            'An active Annual Platform Access & Profile Verification Pass (₹199 + 18% GST) is required to submit job applications.'
        },
        { status: 403 }
      );
    }

    const { data: job } = await supabaseAdmin
      .from('jobs')
      .select('id, title, status, application_deadline, expires_at, created_at, application_count, companies ( name )')
      .eq('id', jobId)
      .maybeSingle();

    if (!job) {
      return NextResponse.json({ success: false, error: 'Job vacancy not found.' }, { status: 404 });
    }

    const now = Date.now();
    const jobCreatedMs = job.created_at ? new Date(job.created_at).getTime() : now;
    const maxLifespanMs = 30 * 24 * 60 * 60 * 1000;
    const isExpired =
      job.status !== 'approved' ||
      (job.expires_at && new Date(job.expires_at).getTime() <= now) ||
      (job.application_deadline && new Date(`${job.application_deadline}T23:59:59Z`).getTime() < now) ||
      now - jobCreatedMs > maxLifespanMs;

    if (isExpired) {
      if (job.status === 'approved') {
        await supabaseAdmin
          .from('jobs')
          .update({ status: 'expired', updated_at: new Date().toISOString() })
          .eq('id', job.id);
      }
      return NextResponse.json(
        { success: false, error: 'This job posting has expired and is no longer accepting applications.' },
        { status: 410 }
      );
    }

    const { data: existingApp } = await supabaseAdmin
      .from('job_applications')
      .select('id')
      .eq('job_id', job.id)
      .eq('candidate_id', candidate.id)
      .maybeSingle();

    if (existingApp) {
      return NextResponse.json(
        { success: false, error: 'You have already applied to this job vacancy.' },
        { status: 409 }
      );
    }

    const nowIso = new Date().toISOString();
    const { data: insertedApp, error: insertErr } = await supabaseAdmin
      .from('job_applications')
      .insert({
        job_id: job.id,
        candidate_id: candidate.id,
        resume_url: candidate.resume_url || resumeFileName || 'Profile Resume',
        cover_message: coverMessage || '',
        status: 'Applied',
        created_at: nowIso,
        updated_at: nowIso
      })
      .select('id, job_id, candidate_id, status, created_at')
      .single();

    if (insertErr || !insertedApp) {
      return safeErrorResponse({
        context: 'jobs_apply_insert',
        internalError: insertErr,
        userMessage: 'Failed to submit job application.',
        status: 500
      });
    }

    await supabaseAdmin
      .from('jobs')
      .update({ application_count: Number(job.application_count ?? 0) + 1 })
      .eq('id', job.id);

    const companyName = (job as any).companies?.name || 'Verified Employer';
    const clientIp = extractClientIp(req.headers);

    const emailLog = await sendAndLogJobApplicationConfirmationEmail({
      userId: user.id,
      recipientEmail: candidate.email || user.email || '',
      studentName: candidate.full_name,
      applicationId: insertedApp.id,
      jobId: job.id,
      jobTitle: job.title,
      companyName,
      appliedAtIso: nowIso,
      clientIp
    });

    await supabaseAdmin.from('audit_logs').insert({
      admin_id: user.id,
      admin_name: candidate.full_name,
      action: 'CANDIDATE_JOB_APPLIED',
      target_type: 'job',
      target_id: job.id,
      details: `Application ${insertedApp.id} submitted by candidate ${candidate.id} from IP ${clientIp}; Email proof ${emailLog?.id || 'recorded'}`
    });

    return NextResponse.json({
      success: true,
      application: insertedApp,
      confirmationEmail: emailLog || null,
      message: `Application submitted to ${companyName}! Confirmation receipt recorded for ${candidate.email}.`
    });
  } catch (err: unknown) {
    return safeErrorResponse({
      context: 'jobs_apply_post',
      internalError: err,
      userMessage: 'Unexpected error while submitting application.',
      status: 500
    });
  }
}
