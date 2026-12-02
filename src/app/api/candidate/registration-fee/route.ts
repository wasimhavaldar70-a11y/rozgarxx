import crypto from 'node:crypto';
import { grantToolkitCredits } from '@/src/lib/creditsServer';
import { NextRequest, NextResponse } from 'next/server';
import { requireAuthenticatedUser } from '@/src/lib/adminAuth';
import { getSupabaseAdmin } from '@/src/lib/otpServer';
import { checkRateLimit } from '@/src/lib/rateLimit';
import { safeErrorResponse } from '@/src/lib/safeError';
import { RegistrationFeeActionSchema, validatePayload } from '@/src/lib/validation';
import {
  ANNUAL_PASS_PLAN_NAME,
  PASS_INCLUDED_DIGITAL_TOOLS,
  extractClientIp,
  recordConsentAuditLog
} from '@/src/lib/legalCompliance';
import { sendAndLogPaymentInvoiceEmail } from '@/src/lib/emailService';
import {
  STUDENT_BASE_FEE_INR,
  GST_RATE_PERCENT,
  STUDENT_GST_AMOUNT_INR,
  STUDENT_TOTAL_PAYABLE_INR,
  STUDENT_TOTAL_PAISE,
  getStudentRegistrationFeeBreakdown,
  generateReceiptNumber
} from '@/src/lib/pricing';

function timingSafeSignatureCheck(expected: string, actual: string): boolean {
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(actual, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

/**
 * GET /api/candidate/registration-fee
 * Returns candidate payment status, itemized GST breakdown (Rs 199 + 18% GST = Rs 234.82),
 * and full transaction history for receipts/history rendering.
 */
export async function GET(req: NextRequest) {
  try {
    const { user, errorResponse } = await requireAuthenticatedUser(req);
    if (!user || errorResponse) return errorResponse!;

    const supabaseAdmin = getSupabaseAdmin();
    const { data: candidate } = await supabaseAdmin
      .from('candidates')
      .select('id, full_name, email, mobile, district, registration_fee_paid, registration_fee_amount, registration_paid_at, registration_expires_at, pass_plan_name, profile_verified_badge')
      .eq('profile_id', user.id)
      .maybeSingle();

    const [{ data: transactions }, { data: emailReceipts }, { data: consentLogs }] = await Promise.all([
      supabaseAdmin
        .from('candidate_payments')
        .select('id, candidate_id, user_id, base_amount, gst_rate, gst_amount, amount, currency, payment_purpose, payment_gateway, order_id, payment_id, status, receipt_number, failure_reason, verified_at, created_at')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(20),
      supabaseAdmin
        .from('email_delivery_logs')
        .select('id, email_type, subject, reference_id, delivery_status, provider, client_ip, payload_snapshot, sent_at')
        .eq('user_id', user.id)
        .order('sent_at', { ascending: false })
        .limit(15),
      supabaseAdmin
        .from('legal_acceptances')
        .select('id, policy_version, consent_context, payment_order_id, ip_address, accepted_non_guarantee, accepted_third_party_employers, accepted_refund_policy, accepted_at')
        .eq('user_id', user.id)
        .order('accepted_at', { ascending: false })
        .limit(10)
    ]);

    const txList = transactions || [];
    const latestPaid = txList.find((t) => t.status === 'paid') || null;
    const notExpired =
      !candidate?.registration_expires_at ||
      new Date(candidate.registration_expires_at).getTime() > Date.now();
    const feePaid = (Boolean(candidate?.registration_fee_paid) || Boolean(latestPaid)) && notExpired;

    return NextResponse.json({
      success: true,
      planName: candidate?.pass_plan_name || ANNUAL_PASS_PLAN_NAME,
      includedDigitalTools: PASS_INCLUDED_DIGITAL_TOOLS,
      feeBreakdown: getStudentRegistrationFeeBreakdown(),
      feePaid,
      profileVerifiedBadge: Boolean(candidate?.profile_verified_badge) && feePaid,
      expiresAt: candidate?.registration_expires_at || null,
      paidAmount: Number(candidate?.registration_fee_amount || latestPaid?.amount || (feePaid ? STUDENT_TOTAL_PAYABLE_INR : 0)),
      paidAt: candidate?.registration_paid_at || latestPaid?.verified_at || latestPaid?.created_at || null,
      candidate: candidate
        ? {
            id: candidate.id,
            fullName: candidate.full_name,
            email: candidate.email,
            mobile: candidate.mobile,
            district: candidate.district
          }
        : null,
      latestPayment: latestPaid,
      transactions: txList,
      emailReceipts: emailReceipts || [],
      consentLogs: consentLogs || []
    });
  } catch (err: unknown) {
    return safeErrorResponse({
      context: 'candidate_registration_fee_get',
      internalError: err,
      userMessage: 'Failed to load student payment status.',
      status: 500
    });
  }
}

/**
 * POST /api/candidate/registration-fee
 * Actions:
 * 1) create_order: Generates Razorpay / Sandbox order for Rs. 234.82 (Rs 199 + 18% GST)
 * 2) verify_payment: Verifies Razorpay HMAC signature + payment status server-side & unlocks access
 * 3) record_failure: Logs failed/cancelled payment attempts without unlocking access
 */
export async function POST(req: NextRequest) {
  try {
    const rateLimit = await checkRateLimit(req, {
      action: 'candidate_registration_payment',
      maxAttempts: 25,
      windowSeconds: 900
    });
    if (!rateLimit.allowed && rateLimit.response) {
      return rateLimit.response;
    }

    const { user, errorResponse } = await requireAuthenticatedUser(req);
    if (!user || errorResponse) return errorResponse!;

    let rawBody: unknown;
    try {
      rawBody = await req.json();
    } catch {
      return NextResponse.json({ success: false, error: 'Invalid JSON request body.' }, { status: 400 });
    }

    const validation = validatePayload(RegistrationFeeActionSchema, rawBody);
    if (!validation.success) {
      return validation.response;
    }
    const payload = validation.data;

    const supabaseAdmin = getSupabaseAdmin();

    // Ensure candidate record exists (or verify role === candidate)
    const { data: profile } = await supabaseAdmin
      .from('profiles')
      .select('id, role, full_name, email, mobile')
      .eq('id', user.id)
      .maybeSingle();

    if (profile && profile.role !== 'candidate') {
      return NextResponse.json(
        { success: false, error: 'The Career Toolkit is only available for student/candidate accounts.' },
        { status: 403 }
      );
    }

    let { data: candidate } = await supabaseAdmin
      .from('candidates')
      .select('id, full_name, email, mobile, registration_fee_paid, registration_fee_amount, registration_paid_at, registration_expires_at')
      .eq('profile_id', user.id)
      .maybeSingle();

    if (!candidate) {
      const fallbackEmail = profile?.email || user.email || `${user.id}@rozgarx.local`;
      const fallbackName = profile?.full_name || user.user_metadata?.full_name || 'Student Candidate';
      const fallbackMobile = profile?.mobile || '9000000000';
      const { data: insertedCand, error: insertCandErr } = await supabaseAdmin
        .from('candidates')
        .insert({
          profile_id: user.id,
          full_name: fallbackName,
          email: fallbackEmail,
          mobile: fallbackMobile,
          district: 'Pune',
          city: 'Pune',
          registration_fee_paid: false,
          registration_fee_amount: 0
        })
        .select('id, full_name, email, mobile, registration_fee_paid, registration_fee_amount, registration_paid_at, registration_expires_at')
        .single();

      if (insertCandErr || !insertedCand) {
        return safeErrorResponse({
          context: 'candidate_registration_create_profile',
          internalError: insertCandErr,
          userMessage: 'Candidate profile not found. Please complete sign-up first.',
          status: 400
        });
      }
      candidate = insertedCand;
    }

    const razorpayKeyId = process.env.RAZORPAY_KEY_ID?.trim() || '';
    const razorpaySecret = process.env.RAZORPAY_KEY_SECRET?.trim() || '';
    const hasLiveRazorpay = Boolean(razorpayKeyId && razorpaySecret);
    const breakdown = getStudentRegistrationFeeBreakdown();

    // =========================================================================
    // ACTION 1: CREATE ORDER (Rs. 199.00 + 18% GST Rs. 35.82 = Rs. 234.82)
    // =========================================================================
    if (payload.action === 'create_order') {
      const consent = payload.consent;

      // Duplicate payment guard: block only while the current toolkit is still active (renewal allowed after expiry)
      const toolkitStillActive =
        Boolean(candidate.registration_fee_paid) &&
        !(
          (candidate as any).registration_expires_at &&
          new Date((candidate as any).registration_expires_at).getTime() <= Date.now()
        );

      if (toolkitStillActive) {
        const { data: latestPaid } = await supabaseAdmin
          .from('candidate_payments')
          .select('receipt_number')
          .eq('user_id', user.id)
          .eq('payment_purpose', 'candidate_registration')
          .eq('status', 'paid')
          .order('verified_at', { ascending: false })
          .limit(1)
          .maybeSingle();
        return NextResponse.json(
          {
            success: false,
            alreadyPaid: true,
            feePaid: true,
            receiptNumber: latestPaid?.receipt_number || null,
            error: 'Your Career Toolkit is already active. Duplicate payment blocked.'
          },
          { status: 409 }
        );
      }

      // Never allow the no-charge sandbox gateway in production
      if (!hasLiveRazorpay && process.env.NODE_ENV === 'production' && process.env.PAYMENTS_SANDBOX !== 'true') {
        return NextResponse.json(
          { success: false, error: 'Online payments are not configured yet. Please try again later.' },
          { status: 503 }
        );
      }

      if (hasLiveRazorpay) {
        const authString = Buffer.from(`${razorpayKeyId}:${razorpaySecret}`).toString('base64');
        const receiptCode = `rcpt_${candidate.id.replace(/-/g, '').slice(0, 12)}_${Date.now().toString().slice(-6)}`;

        const rzpRes = await fetch('https://api.razorpay.com/v1/orders', {
          method: 'POST',
          headers: {
            Authorization: `Basic ${authString}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            amount: STUDENT_TOTAL_PAISE,
            currency: 'INR',
            receipt: receiptCode,
            notes: {
              candidate_id: candidate.id,
              user_id: user.id,
              purpose: 'candidate_registration',
              plan_name: ANNUAL_PASS_PLAN_NAME,
              base_amount: String(STUDENT_BASE_FEE_INR),
              gst_rate: String(GST_RATE_PERCENT),
              gst_amount: String(STUDENT_GST_AMOUNT_INR)
            }
          })
        });

        const rzpData = await rzpRes.json().catch(() => null);
        if (!rzpRes.ok || !rzpData?.id) {
          return safeErrorResponse({
            context: 'razorpay_create_order',
            internalError: rzpData || `HTTP ${rzpRes.status}`,
            userMessage: 'Unable to initiate Razorpay payment order. Please try again shortly.',
            status: 502
          });
        }

        const consentAudit = await recordConsentAuditLog({
          userId: user.id,
          role: 'candidate',
          acceptedTerms: consent.refundAndPolicies,
          acceptedPrivacy: consent.refundAndPolicies,
          acceptedRefundPolicy: consent.refundAndPolicies,
          acceptedNonGuarantee: consent.noJobGuarantee,
          acceptedThirdPartyEmployers: consent.thirdPartyEmployers,
          consentContext: 'checkout_payment',
          paymentOrderId: rzpData.id,
          headers: req.headers
        });

        const { error: insertOrderErr } = await supabaseAdmin.from('candidate_payments').insert({
          candidate_id: candidate.id,
          user_id: user.id,
          base_amount: STUDENT_BASE_FEE_INR,
          gst_rate: GST_RATE_PERCENT,
          gst_amount: STUDENT_GST_AMOUNT_INR,
          amount: STUDENT_TOTAL_PAYABLE_INR,
          currency: 'INR',
          payment_purpose: 'candidate_registration',
          payment_gateway: 'razorpay',
          order_id: rzpData.id,
          status: 'pending',
          metadata: {
            receiptCode,
            planName: ANNUAL_PASS_PLAN_NAME,
            consentId: consentAudit?.id || null,
            consentIp: consentAudit?.ip_address || extractClientIp(req.headers)
          }
        });

        if (insertOrderErr) {
          return safeErrorResponse({
            context: 'candidate_payment_record_live_order',
            internalError: insertOrderErr,
            userMessage: 'Could not initialize payment transaction record.',
            status: 500
          });
        }

        return NextResponse.json({
          success: true,
          gatewayMode: 'razorpay_live',
          keyId: razorpayKeyId,
          orderId: rzpData.id,
          planName: ANNUAL_PASS_PLAN_NAME,
          includedDigitalTools: PASS_INCLUDED_DIGITAL_TOOLS,
          consentAuditId: consentAudit?.id || null,
          amount: STUDENT_TOTAL_PAISE,
          amountPaise: STUDENT_TOTAL_PAISE,
          amountInr: STUDENT_TOTAL_PAYABLE_INR,
          breakdown,
          currency: 'INR',
          candidate: {
            name: candidate.full_name,
            email: candidate.email,
            contact: candidate.mobile
          }
        });
      }

      // Sandbox Test Gateway Order (still tracked & server-verified in candidate_payments)
      const sandboxOrderId = `order_sandbox_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
      const consentAudit = await recordConsentAuditLog({
        userId: user.id,
        role: 'candidate',
        acceptedTerms: consent.refundAndPolicies,
        acceptedPrivacy: consent.refundAndPolicies,
        acceptedRefundPolicy: consent.refundAndPolicies,
        acceptedNonGuarantee: consent.noJobGuarantee,
        acceptedThirdPartyEmployers: consent.thirdPartyEmployers,
        consentContext: 'checkout_payment',
        paymentOrderId: sandboxOrderId,
        headers: req.headers
      });

      const { error: sandboxInsertErr } = await supabaseAdmin.from('candidate_payments').insert({
        candidate_id: candidate.id,
        user_id: user.id,
        base_amount: STUDENT_BASE_FEE_INR,
        gst_rate: GST_RATE_PERCENT,
        gst_amount: STUDENT_GST_AMOUNT_INR,
        amount: STUDENT_TOTAL_PAYABLE_INR,
        currency: 'INR',
        payment_purpose: 'candidate_registration',
        payment_gateway: 'razorpay_test_mode',
        order_id: sandboxOrderId,
        status: 'pending',
        metadata: {
          mode: 'sandbox_test',
          planName: ANNUAL_PASS_PLAN_NAME,
          consentId: consentAudit?.id || null,
          consentIp: consentAudit?.ip_address || extractClientIp(req.headers)
        }
      });

      if (sandboxInsertErr) {
        return safeErrorResponse({
          context: 'candidate_payment_record_sandbox_order',
          internalError: sandboxInsertErr,
          userMessage: 'Could not create registration payment order.',
          status: 500
        });
      }

      return NextResponse.json({
        success: true,
        gatewayMode: 'sandbox_test',
        keyId: null,
        orderId: sandboxOrderId,
        planName: ANNUAL_PASS_PLAN_NAME,
        includedDigitalTools: PASS_INCLUDED_DIGITAL_TOOLS,
        consentAuditId: consentAudit?.id || null,
        amount: STUDENT_TOTAL_PAISE,
        amountPaise: STUDENT_TOTAL_PAISE,
        amountInr: STUDENT_TOTAL_PAYABLE_INR,
        breakdown,
        currency: 'INR',
        candidate: {
          name: candidate.full_name,
          email: candidate.email,
          contact: candidate.mobile
        }
      });
    }

    // =========================================================================
    // ACTION 2: VERIFY PAYMENT & UNLOCK STUDENT ACCOUNT
    // =========================================================================
    if (payload.action === 'verify_payment') {
      const { orderId } = payload;
      const incomingPaymentId = payload.paymentId || '';
      const incomingSignature = payload.signature || '';

      const { data: orderRow } = await supabaseAdmin
        .from('candidate_payments')
        .select('*')
        .eq('order_id', orderId)
        .eq('user_id', user.id)
        .maybeSingle();

      if (!orderRow) {
        return NextResponse.json(
          { success: false, error: 'Payment order not found or does not belong to your account.' },
          { status: 404 }
        );
      }

      // Idempotent guard if already paid
      if (orderRow.status === 'paid') {
        return NextResponse.json({
          success: true,
          verified: true,
          alreadyPaid: true,
          feePaid: true,
          amount: Number(orderRow.amount),
          baseAmount: Number(orderRow.base_amount || STUDENT_BASE_FEE_INR),
          gstAmount: Number(orderRow.gst_amount || STUDENT_GST_AMOUNT_INR),
          gstRate: Number(orderRow.gst_rate || GST_RATE_PERCENT),
          receiptNumber: orderRow.receipt_number || generateReceiptNumber(orderRow.payment_id),
          paidAt: orderRow.verified_at || orderRow.created_at,
          payment: orderRow
        });
      }

      // Reject retry on an order marked failed
      if (orderRow.status === 'failed') {
        return NextResponse.json(
          {
            success: false,
            error: 'This payment order already failed or was cancelled. Please initiate a fresh checkout.'
          },
          { status: 400 }
        );
      }

      const isSandboxOrder = orderId.startsWith('order_sandbox_');
      const sandboxAllowed = process.env.NODE_ENV !== 'production' || process.env.PAYMENTS_SANDBOX === 'true';
      if (isSandboxOrder && (hasLiveRazorpay || !sandboxAllowed)) {
        return NextResponse.json(
          { success: false, error: 'Sandbox orders cannot be verified when live Razorpay gateway is active.' },
          { status: 403 }
        );
      }

      let verifiedPaymentId = incomingPaymentId;

      if (!isSandboxOrder) {
        if (!hasLiveRazorpay || !incomingPaymentId || !incomingSignature) {
          return NextResponse.json(
            { success: false, error: 'Payment verification requires valid Razorpay payment ID and HMAC signature.' },
            { status: 400 }
          );
        }

        const expectedSig = crypto
          .createHmac('sha256', razorpaySecret)
          .update(`${orderId}|${incomingPaymentId}`)
          .digest('hex');

        if (!timingSafeSignatureCheck(expectedSig, incomingSignature)) {
          await supabaseAdmin
            .from('candidate_payments')
            .update({
              status: 'failed',
              failure_reason: 'Signature verification mismatch',
              updated_at: new Date().toISOString()
            })
            .eq('id', orderRow.id);

          return NextResponse.json(
            { success: false, error: 'Razorpay payment signature verification failed.' },
            { status: 400 }
          );
        }

        // Cross-check payment status & amount directly with Razorpay Payments API
        const authString = Buffer.from(`${razorpayKeyId}:${razorpaySecret}`).toString('base64');
        const rzpPayRes = await fetch(`https://api.razorpay.com/v1/payments/${encodeURIComponent(incomingPaymentId)}`, {
          headers: { Authorization: `Basic ${authString}` }
        });
        const rzpPayment = await rzpPayRes.json().catch(() => null);

        const validStatus = rzpPayment && rzpPayment.status === 'captured';
        const validAmount = rzpPayment && Number(rzpPayment.amount) === STUDENT_TOTAL_PAISE;
        const validOrder = rzpPayment && rzpPayment.order_id === orderId;

        if (!rzpPayRes.ok || !validStatus || !validAmount || !validOrder) {
          await supabaseAdmin
            .from('candidate_payments')
            .update({
              status: 'failed',
              payment_id: incomingPaymentId,
              failure_reason: `Gateway status check failed (${rzpPayment?.status || rzpPayRes.status})`,
              updated_at: new Date().toISOString()
            })
            .eq('id', orderRow.id);

          return NextResponse.json(
            { success: false, error: 'Payment was not captured for the exact payable amount (Rs 234.82). If money was deducted, it will be auto-refunded by Razorpay.' },
            { status: 400 }
          );
        }
      } else {
        // Strict Sandbox verification: must match pending test_mode row created for this user
        if (orderRow.payment_gateway !== 'razorpay_test_mode' || Number(orderRow.amount) !== STUDENT_TOTAL_PAYABLE_INR) {
          return NextResponse.json(
            { success: false, error: 'Invalid sandbox payment order.' },
            { status: 400 }
          );
        }
        verifiedPaymentId =
          incomingPaymentId && incomingPaymentId.startsWith('pay_sandbox_')
            ? incomingPaymentId
            : `pay_sandbox_${crypto.randomBytes(6).toString('hex')}`;
      }

      // Check if another concurrent payment already marked user paid (prevents double charge unlock conflict)
      const renewalCutoffIso = new Date(Date.now() - 365 * 24 * 60 * 60 * 1000).toISOString();
      const { data: concurrentPaid } = await supabaseAdmin
        .from('candidate_payments')
        .select('id, receipt_number, payment_id, amount, verified_at')
        .eq('user_id', user.id)
        .eq('payment_purpose', 'candidate_registration')
        .eq('status', 'paid')
        .gt('verified_at', renewalCutoffIso)
        .order('verified_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (concurrentPaid) {
        return NextResponse.json({
          success: true,
          verified: true,
          alreadyPaid: true,
          feePaid: true,
          receiptNumber: concurrentPaid.receipt_number,
          amount: Number(concurrentPaid.amount),
          paidAt: concurrentPaid.verified_at
        });
      }

      const paidNowIso = new Date().toISOString();
      const expiresAtIso = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString();
      const receiptNumber = generateReceiptNumber(verifiedPaymentId);
      const clientIp = extractClientIp(req.headers);

      const { data: updatedPayment, error: payUpdateErr } = await supabaseAdmin
        .from('candidate_payments')
        .update({
          payment_id: verifiedPaymentId,
          status: 'paid',
          receipt_number: receiptNumber,
          failure_reason: null,
          verified_at: paidNowIso,
          updated_at: paidNowIso
        })
        .eq('id', orderRow.id)
        .select('*')
        .single();

      if (payUpdateErr) {
        return safeErrorResponse({
          context: 'candidate_payment_mark_paid',
          internalError: payUpdateErr,
          userMessage: 'Failed to finalize payment verification.',
          status: 500
        });
      }

      const { error: candUpdateErr } = await supabaseAdmin
        .from('candidates')
        .update({
          registration_fee_paid: true,
          registration_fee_amount: STUDENT_TOTAL_PAYABLE_INR,
          registration_paid_at: paidNowIso,
          registration_expires_at: expiresAtIso,
          pass_plan_name: ANNUAL_PASS_PLAN_NAME,
          profile_verified_badge: true,
          updated_at: paidNowIso
        })
        .eq('id', candidate.id);

      if (candUpdateErr) {
        return safeErrorResponse({
          context: 'candidate_activate_paid_access',
          internalError: candUpdateErr,
          userMessage: 'Payment captured, but failed to activate student account. Please contact support.',
          status: 500
        });
      }

      // Career Toolkit includes RozgarX Credits (idempotent per order).
      await grantToolkitCredits(supabaseAdmin, user.id, orderId);

      const emailReceipt = candidate.email
        ? await sendAndLogPaymentInvoiceEmail({
            userId: user.id,
            recipientEmail: candidate.email,
            studentName: candidate.full_name || 'Student Candidate',
            receiptNumber,
            orderId,
            paymentId: verifiedPaymentId,
            paidAtIso: paidNowIso,
            expiresAtIso,
            clientIp
          })
        : null;

      // Write notification and audit log
      await supabaseAdmin.from('notifications').insert({
        user_id: user.id,
        role: 'candidate',
        title: 'Career Toolkit Activated',
        message: `Paid Rs ${STUDENT_TOTAL_PAYABLE_INR.toFixed(2)} (incl. 18% GST) for ${ANNUAL_PASS_PLAN_NAME}. Invoice ${receiptNumber}. Verified Profile Badge, Resume Builder save and 120 RozgarX Credits unlocked for 1 year.`,
        type: 'success',
        link: '/candidate/dashboard'
      });

      await supabaseAdmin.from('audit_logs').insert({
        admin_id: user.id,
        admin_name: candidate.full_name || 'Student Candidate',
        action: 'CANDIDATE_REGISTRATION_PAID',
        target_type: 'payment',
        target_id: candidate.id,
        details: `Verified ${orderRow.payment_gateway} payment Rs ${STUDENT_TOTAL_PAYABLE_INR.toFixed(2)} (${ANNUAL_PASS_PLAN_NAME}) | Order ${orderId} | Receipt ${receiptNumber} | IP ${clientIp} | InvoiceLog ${emailReceipt?.id || 'recorded'}`
      });

      return NextResponse.json({
        success: true,
        verified: true,
        feePaid: true,
        profileVerifiedBadge: true,
        planName: ANNUAL_PASS_PLAN_NAME,
        includedDigitalTools: PASS_INCLUDED_DIGITAL_TOOLS,
        expiresAt: expiresAtIso,
        amount: STUDENT_TOTAL_PAYABLE_INR,
        baseAmount: STUDENT_BASE_FEE_INR,
        gstRate: GST_RATE_PERCENT,
        gstAmount: STUDENT_GST_AMOUNT_INR,
        receiptNumber,
        paidAt: paidNowIso,
        gatewayMode: isSandboxOrder ? 'sandbox_test' : 'razorpay_live',
        payment: updatedPayment,
        emailReceipt
      });
    }

    // =========================================================================
    // ACTION 3: RECORD FAILED / CANCELLED PAYMENT (Never unlocks access!)
    // =========================================================================
    if (payload.action === 'record_failure') {
      const { orderId, reason, status } = payload;
      const reasonText =
        reason ||
        (status === 'cancelled'
          ? 'Payment cancelled by student in checkout.'
          : 'Payment failed at gateway.');

      await supabaseAdmin
        .from('candidate_payments')
        .update({
          status: 'failed',
          failure_reason: reasonText,
          updated_at: new Date().toISOString()
        })
        .eq('order_id', orderId)
        .eq('user_id', user.id)
        .eq('status', 'pending');

      return NextResponse.json({
        success: true,
        feePaid: Boolean(candidate.registration_fee_paid),
        recordedStatus: 'failed',
        reason: reasonText
      });
    }

    return NextResponse.json({ success: false, error: 'Unsupported payment action.' }, { status: 400 });
  } catch (err: unknown) {
    return safeErrorResponse({
      context: 'candidate_registration_fee_post',
      internalError: err,
      userMessage: 'Failed to process registration payment.',
      status: 500
    });
  }
}
