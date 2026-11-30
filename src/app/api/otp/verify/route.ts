import { NextRequest, NextResponse } from 'next/server';
import {
  generateSecureToken,
  getSupabaseAdmin,
  normalizeIndianMobile,
  sha256
} from '@/src/lib/otpServer';
import { checkRateLimit } from '@/src/lib/rateLimit';
import { validatePayload, VerifyOtpSchema } from '@/src/lib/validation';
import { safeErrorResponse } from '@/src/lib/safeError';

export async function POST(req: NextRequest) {
  try {
    const ipLimit = await checkRateLimit(req, {
      action: 'verify_otp_ip',
      maxAttempts: 15,
      windowSeconds: 900
    });
    if (!ipLimit.allowed && ipLimit.response) {
      return ipLimit.response;
    }

    const rawBody = await req.json().catch(() => null);
    if (!rawBody || typeof rawBody !== 'object') {
      return NextResponse.json(
        { success: false, error: 'Invalid or empty JSON request body' },
        { status: 400 }
      );
    }

    const validation = validatePayload(VerifyOtpSchema, rawBody);
    if (!validation.success) {
      return validation.response;
    }

    const { challengeId, mobile, otp, role } = validation.data;
    const normalized = normalizeIndianMobile(mobile);
    if (!normalized.isValid) {
      return NextResponse.json(
        { success: false, error: normalized.error },
        { status: 400 }
      );
    }

    const authKey = process.env.MSG91_AUTH_KEY || '';
    if (!authKey) {
      return NextResponse.json(
        { success: false, error: 'MSG91_AUTH_KEY is not configured on the server.' },
        { status: 503 }
      );
    }

    const supabaseAdmin = getSupabaseAdmin();

    const { data: attemptRows, error: attemptError } = await supabaseAdmin.rpc(
      'increment_otp_verify_attempt',
      {
        p_challenge_id: challengeId,
        p_phone: normalized.storageFormat,
        p_purpose: `${role}_registration`,
        p_max_attempts: 5
      }
    );

    const attempt = Array.isArray(attemptRows) ? attemptRows[0] : attemptRows;
    if (attemptError || !attempt) {
      return safeErrorResponse({
        context: 'otp_verify_attempt_lock',
        internalError: attemptError,
        userMessage: 'Unable to validate OTP session at this moment. Please try again.',
        status: 500
      });
    }

    if (!attempt.allowed) {
      const denyStatus = attempt.challenge_status === 'failed' ? 429 : 400;
      return NextResponse.json(
        {
          success: false,
          error: attempt.message || 'Unable to verify OTP. Please request a new code.'
        },
        { status: denyStatus }
      );
    }

    const verifyUrl = `https://control.msg91.com/api/v5/otp/verify?mobile=${encodeURIComponent(
      normalized.msg91Format
    )}&otp=${encodeURIComponent(otp.trim())}`;
    const verifyRes = await fetch(verifyUrl, {
      method: 'GET',
      headers: { authkey: authKey }
    });
    const verifyData = (await verifyRes.json().catch(() => null)) as {
      type?: string;
      message?: string;
    } | null;

    if (!verifyData || verifyData.type !== 'success') {
      const remaining = Number(attempt.remaining_attempts ?? 0);
      if (remaining <= 0) {
        await supabaseAdmin
          .from('otp_challenges')
          .update({ status: 'failed' })
          .eq('id', challengeId);
      }
      return NextResponse.json(
        {
          success: false,
          error:
            remaining > 0
              ? `Incorrect OTP. ${remaining} attempt(s) remaining.`
              : 'Incorrect OTP. Maximum attempts reached. Please request a new code.'
        },
        { status: 400 }
      );
    }

    const rawApprovalToken = generateSecureToken();
    const tokenHash = sha256(rawApprovalToken);

    const { data: approved, error: approvalError } = await supabaseAdmin.rpc(
      'verify_challenge_and_approve',
      {
        p_challenge_id: challengeId,
        p_phone: normalized.storageFormat,
        p_role: role,
        p_token_hash: tokenHash,
        p_approval_minutes: 10
      }
    );

    if (approvalError || !approved) {
      return safeErrorResponse({
        context: 'otp_verify_approval',
        internalError: approvalError,
        userMessage: 'Unable to record verification approval. Please request a new OTP.',
        status: 500
      });
    }

    return NextResponse.json({
      success: true,
      message: 'Mobile number verified successfully via SMS OTP.',
      approvalToken: rawApprovalToken,
      verifiedMobile: normalized.storageFormat,
      displayMobile: normalized.displayFormat,
      expiresInSeconds: 600
    });
  } catch (err: unknown) {
    return safeErrorResponse({
      context: 'otp_verify_unhandled',
      internalError: err,
      userMessage: 'An unexpected error occurred during OTP verification. Please try again.',
      status: 500
    });
  }
}
