import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { requireAuthenticatedUser } from '@/src/lib/adminAuth';
import { getSupabaseAdmin, sha256 } from '@/src/lib/otpServer';
import { checkRateLimit } from '@/src/lib/rateLimit';
import { safeErrorResponse } from '@/src/lib/safeError';

const STUDENT_REGISTRATION_FEE_INR = 199;

function getRazorpayConfig() {
  const keyId = (process.env.RAZORPAY_KEY_ID || '').trim();
  const keySecret = (process.env.RAZORPAY_KEY_SECRET || '').trim();
  return {
    keyId,
    keySecret,
    isLiveConfigured: Boolean(keyId && keySecret)
  };
}

/**
 * GET /api/candidate/registration-fee
 * Returns the authenticated candidate's ₹199 registration payment status and gateway mode.
 */
export async function GET(req: NextRequest) {
  try {
    const rateLimit = await checkRateLimit(req, {
      action: 'candidate_reg_fee_status',
      maxAttempts: 60,
      windowSeconds: 900
    });
    if (!rateLimit.allowed && rateLimit.response) return rateLimit.response;

    const { user, errorResponse } = await requireAuthenticatedUser(req);
    if (!user || errorResponse) return errorResponse!;

    const supabaseAdmin = getSupabaseAdmin();
    const { data: candidate, error: candError } = await supabaseAdmin
      .from('candidates')
      .select('id, full_name, email, district, city, registration_fee_paid, registration_fee_amount, registration_paid_at')
      .eq('profile_id', user.id)
      .maybeSingle();

    if (candError) {
      return safeErrorResponse({
        context: 'candidate_reg_fee_get',
        internalError: candError,
        userMessage: 'Unable to fetch registration payment status.',
        status: 500
      });
    }

    if (!candidate) {
      return NextResponse.json(
        { success: false, error: 'Candidate profile not found.' },
        { status: 404 }
      );
    }

    const { data: latestPayment } = await supabaseAdmin
      .from('candidate_payments')
      .select('id, amount, currency, payment_gateway, order_id, payment_id, status, created_at')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    const gateway = getRazorpayConfig();

    return NextResponse.json({
      success: true,
      candidateId: candidate.id,
      registrationFeePaid: Boolean(candidate.registration_fee_paid),
      registrationPaidAt: candidate.registration_paid_at || null,
      amountInr: Number(candidate.registration_fee_amount || STUDENT_REGISTRATION_FEE_INR),
      gatewayMode: gateway.isLiveConfigured ? 'razorpay' : 'sandbox_test',
      latestPayment: latestPayment || null
    });
  } catch (err: unknown) {
    return safeErrorResponse({
      context: 'candidate_reg_fee_get_unhandled',
      internalError: err,
      userMessage: 'Unable to verify registration fee status.',
      status: 500
    });
  }
}

/**
 * POST /api/candidate/registration-fee
 * Handles order creation & payment verification for the ₹199 student registration fee,
 * unlocking full platform access upon payment completion.
 */
export async function POST(req: NextRequest) {
  try {
    const rateLimit = await checkRateLimit(req, {
      action: 'candidate_reg_fee_pay',
      maxAttempts: 20,
      windowSeconds: 900
    });
    if (!rateLimit.allowed && rateLimit.response) return rateLimit.response;

    const { user, errorResponse } = await requireAuthenticatedUser(req);
    if (!user || errorResponse) return errorResponse!;

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ success: false, error: 'Invalid request payload.' }, { status: 400 });
    }

    const supabaseAdmin = getSupabaseAdmin();
    const { data: profile } = await supabaseAdmin
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .maybeSingle();

    if (profile?.role !== 'candidate') {
      return NextResponse.json(
        { success: false, error: 'Only student/candidate accounts require ₹199 registration activation.' },
        { status: 403 }
      );
    }

    const { data: candidate, error: candError } = await supabaseAdmin
      .from('candidates')
      .select('id, registration_fee_paid')
      .eq('profile_id', user.id)
      .maybeSingle();

    if (candError || !candidate) {
      return NextResponse.json(
        { success: false, error: 'Candidate profile record not found.' },
        { status: 404 }
      );
    }

    if (candidate.registration_fee_paid) {
      return NextResponse.json({
        success: true,
        alreadyPaid: true,
        registrationFeePaid: true,
        message: 'Student registration fee (₹199) is already paid and platform access is active.'
      });
    }

    const gateway = getRazorpayConfig();
    const action = body.action === 'verify_payment' ? 'verify_payment' : 'create_order';

    if (action === 'create_order') {
      if (gateway.isLiveConfigured) {
        const authBasic = Buffer.from(`${gateway.keyId}:${gateway.keySecret}`).toString('base64');
        const rzRes = await fetch('https://api.razorpay.com/v1/orders', {
          method: 'POST',
          headers: {
            Authorization: `Basic ${authBasic}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            amount: STUDENT_REGISTRATION_FEE_INR * 100,
            currency: 'INR',
            receipt: `reg_${candidate.id.slice(0, 12)}_${Date.now()}`,
            notes: {
              userId: user.id,
              candidateId: candidate.id,
              purpose: 'candidate_registration'
            }
          })
        });

        const rzData = (await rzRes.json().catch(() => null)) as { id?: string } | null;
        if (!rzRes.ok || !rzData?.id) {
          return safeErrorResponse({
            context: 'razorpay_create_order',
            internalError: rzData,
            userMessage: 'Unable to initialize Razorpay payment order. Please try again.',
            status: 502
          });
        }

        await supabaseAdmin.from('candidate_payments').insert({
          candidate_id: candidate.id,
          user_id: user.id,
          amount: STUDENT_REGISTRATION_FEE_INR,
          currency: 'INR',
          payment_purpose: 'candidate_registration',
          payment_gateway: 'razorpay',
          order_id: rzData.id,
          status: 'pending'
        });

        return NextResponse.json({
          success: true,
          gatewayMode: 'razorpay',
          keyId: gateway.keyId,
          orderId: rzData.id,
          amountInr: STUDENT_REGISTRATION_FEE_INR,
          currency: 'INR'
        });
      }

      // Sandbox Test Order when Razorpay API credentials are not yet configured
      const sandboxOrderId = `order_sandbox_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
      await supabaseAdmin.from('candidate_payments').insert({
        candidate_id: candidate.id,
        user_id: user.id,
        amount: STUDENT_REGISTRATION_FEE_INR,
        currency: 'INR',
        payment_purpose: 'candidate_registration',
        payment_gateway: 'razorpay_test_mode',
        order_id: sandboxOrderId,
        status: 'pending'
      });

      return NextResponse.json({
        success: true,
        gatewayMode: 'sandbox_test',
        orderId: sandboxOrderId,
        amountInr: STUDENT_REGISTRATION_FEE_INR,
        currency: 'INR',
        notice: 'Test checkout mode active because live Razorpay credentials are not yet configured.'
      });
    }

    // action === 'verify_payment'
    const orderId = typeof body.orderId === 'string' ? body.orderId.trim() : '';
    const rawPaymentId = typeof body.paymentId === 'string' ? body.paymentId.trim() : '';
    const signature = typeof body.signature === 'string' ? body.signature.trim() : '';

    if (!orderId) {
      return NextResponse.json({ success: false, error: 'Payment orderId is required.' }, { status: 400 });
    }

    let resolvedPaymentId = rawPaymentId;
    let gatewayName = 'razorpay';

    if (gateway.isLiveConfigured) {
      if (!rawPaymentId || !signature) {
        return NextResponse.json(
          { success: false, error: 'Payment ID and cryptographic signature are required.' },
          { status: 400 }
        );
      }

      const expectedSig = crypto
        .createHmac('sha256', gateway.keySecret)
        .update(`${orderId}|${rawPaymentId}`)
        .digest('hex');

      const sigValid =
        expectedSig.length === signature.length &&
        crypto.timingSafeEqual(Buffer.from(expectedSig), Buffer.from(signature));

      if (!sigValid) {
        return NextResponse.json(
          { success: false, error: 'Payment signature verification failed.' },
          { status: 400 }
        );
      }
    } else {
      // Strictly verify the pending sandbox order belongs to this authenticated user
      const { data: pendingOrder } = await supabaseAdmin
        .from('candidate_payments')
        .select('id, status')
        .eq('order_id', orderId)
        .eq('user_id', user.id)
        .eq('payment_gateway', 'razorpay_test_mode')
        .maybeSingle();

      if (!pendingOrder) {
        return NextResponse.json(
          { success: false, error: 'Invalid or unrecognized sandbox payment order for your account.' },
          { status: 400 }
        );
      }

      gatewayName = 'razorpay_test_mode';
      resolvedPaymentId = rawPaymentId || `pay_sandbox_${crypto.randomBytes(6).toString('hex')}`;
    }

    const nowIso = new Date().toISOString();

    await supabaseAdmin
      .from('candidate_payments')
      .update({
        payment_id: resolvedPaymentId,
        status: 'paid',
        updated_at: nowIso
      })
      .eq('order_id', orderId)
      .eq('user_id', user.id);

    const { error: activateErr } = await supabaseAdmin
      .from('candidates')
      .update({
        registration_fee_paid: true,
        registration_fee_amount: STUDENT_REGISTRATION_FEE_INR,
        registration_paid_at: nowIso,
        updated_at: nowIso
      })
      .eq('id', candidate.id);

    if (activateErr) {
      return safeErrorResponse({
        context: 'candidate_reg_fee_activate',
        internalError: activateErr,
        userMessage: 'Payment verified, but platform activation could not be completed. Contact support.',
        status: 500
      });
    }

    await supabaseAdmin.from('audit_logs').insert({
      admin_id: null,
      admin_name: 'Payment Verification',
      action: 'CANDIDATE_REGISTRATION_FEE_PAID',
      target_type: 'candidate',
      target_id: sha256(candidate.id).slice(0, 16),
      details: `₹${STUDENT_REGISTRATION_FEE_INR} student registration fee paid via ${gatewayName}; platform access granted.`
    });

    return NextResponse.json({
      success: true,
      registrationFeePaid: true,
      registrationPaidAt: nowIso,
      orderId,
      paymentId: resolvedPaymentId,
      gatewayMode: gateway.isLiveConfigured ? 'razorpay' : 'sandbox_test',
      message: '₹199 registration fee verified! Full RozgarX platform access is now unlocked.'
    });
  } catch (err: unknown) {
    return safeErrorResponse({
      context: 'candidate_reg_fee_post_unhandled',
      internalError: err,
      userMessage: 'Unable to process registration fee verification right now.',
      status: 500
    });
  }
}
