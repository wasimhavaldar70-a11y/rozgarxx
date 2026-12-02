import crypto from 'node:crypto';
import { grantToolkitCredits } from '@/src/lib/creditsServer';
import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseAdmin, sha256 } from '@/src/lib/otpServer';
import { safeErrorResponse } from '@/src/lib/safeError';
import { ANNUAL_PASS_PLAN_NAME } from '@/src/lib/legalCompliance';
import { sendAndLogPaymentInvoiceEmail } from '@/src/lib/emailService';
import {
  STUDENT_BASE_FEE_INR,
  GST_RATE_PERCENT,
  STUDENT_GST_AMOUNT_INR,
  STUDENT_TOTAL_PAYABLE_INR,
  STUDENT_TOTAL_PAISE,
  generateReceiptNumber
} from '@/src/lib/pricing';

function timingSafeHexEquals(aHex: string, bHex: string): boolean {
  const a = Buffer.from(aHex, 'utf8');
  const b = Buffer.from(bHex, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

/**
 * POST /api/webhooks/razorpay
 * Server-to-server Razorpay Webhook Handler:
 * 1. Verifies HMAC-SHA256 x-razorpay-signature against RAZORPAY_WEBHOOK_SECRET
 * 2. Deduplicates replay deliveries via payment_webhook_events
 * 3. Activates candidate paid access ONLY when payment is captured/paid for exact Rs 234.82 (23482 paise)
 */
export async function POST(req: NextRequest) {
  try {
    const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET?.trim() || '';
    if (!webhookSecret) {
      return NextResponse.json(
        { success: false, error: 'Razorpay webhook secret not configured.' },
        { status: 503 }
      );
    }

    const signature = req.headers.get('x-razorpay-signature')?.trim() || '';
    if (!signature) {
      return NextResponse.json({ success: false, error: 'Missing webhook signature header.' }, { status: 401 });
    }

    const rawBody = await req.text();
    const expectedSignature = crypto
      .createHmac('sha256', webhookSecret)
      .update(rawBody)
      .digest('hex');

    if (!timingSafeHexEquals(expectedSignature, signature)) {
      return NextResponse.json({ success: false, error: 'Invalid webhook signature.' }, { status: 401 });
    }

    let event: any;
    try {
      event = JSON.parse(rawBody);
    } catch {
      return NextResponse.json({ success: false, error: 'Malformed webhook JSON payload.' }, { status: 400 });
    }

    const eventType = String(event?.event || '');
    const eventId = req.headers.get('x-razorpay-event-id')?.trim() || sha256(rawBody);
    const paymentEntity = event?.payload?.payment?.entity;
    const orderEntity = event?.payload?.order?.entity;

    const orderId: string | undefined = paymentEntity?.order_id || orderEntity?.id;
    const paymentId: string | undefined = paymentEntity?.id;
    const paidPaise = Number(paymentEntity?.amount ?? orderEntity?.amount_paid ?? orderEntity?.amount ?? 0);

    const supabaseAdmin = getSupabaseAdmin();

    // Idempotency check in payment_webhook_events
    const { data: existingEvent } = await supabaseAdmin
      .from('payment_webhook_events')
      .select('id')
      .eq('provider', 'razorpay')
      .eq('event_id', eventId)
      .maybeSingle();

    if (existingEvent) {
      return NextResponse.json({ success: true, deduplicated: true });
    }

    await supabaseAdmin.from('payment_webhook_events').insert({
      provider: 'razorpay',
      event_id: eventId,
      event_type: eventType,
      payload: event
    });

    if (!orderId) {
      return NextResponse.json({ success: true, ignored: true, reason: 'No order_id in event' });
    }

    const { data: paymentRow } = await supabaseAdmin
      .from('candidate_payments')
      .select('*')
      .eq('order_id', orderId)
      .maybeSingle();

    if (!paymentRow) {
      return NextResponse.json({ success: true, ignored: true, reason: 'Order not managed by RozgarX' });
    }

    if (eventType === 'payment.captured' || eventType === 'order.paid') {
      if (paidPaise !== STUDENT_TOTAL_PAISE) {
        await supabaseAdmin
          .from('candidate_payments')
          .update({
            status: 'failed',
            payment_id: paymentId || paymentRow.payment_id,
            failure_reason: `Amount mismatch on webhook: received ${paidPaise} paise, expected ${STUDENT_TOTAL_PAISE} paise.`,
            updated_at: new Date().toISOString()
          })
          .eq('id', paymentRow.id)
          .neq('status', 'paid');

        return NextResponse.json({ success: false, error: 'Payment amount mismatch.' }, { status: 400 });
      }

      if (paymentRow.status !== 'paid') {
        const nowIso = new Date().toISOString();
        const expiresAtIso = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString();
        const receiptNumber = generateReceiptNumber(paymentId || orderId);

        await supabaseAdmin
          .from('candidate_payments')
          .update({
            status: 'paid',
            payment_id: paymentId || paymentRow.payment_id,
            receipt_number: receiptNumber,
            base_amount: STUDENT_BASE_FEE_INR,
            gst_rate: GST_RATE_PERCENT,
            gst_amount: STUDENT_GST_AMOUNT_INR,
            amount: STUDENT_TOTAL_PAYABLE_INR,
            failure_reason: null,
            verified_at: nowIso,
            updated_at: nowIso
          })
          .eq('id', paymentRow.id);

        if (paymentRow.candidate_id) {
          const { data: candInfo } = await supabaseAdmin
            .from('candidates')
            .update({
              registration_fee_paid: true,
              registration_fee_amount: STUDENT_TOTAL_PAYABLE_INR,
              registration_paid_at: nowIso,
              registration_expires_at: expiresAtIso,
              pass_plan_name: ANNUAL_PASS_PLAN_NAME,
              profile_verified_badge: true,
              updated_at: nowIso
            })
            .eq('id', paymentRow.candidate_id)
            .select('full_name, email')
            .maybeSingle();

          // Career Toolkit includes RozgarX Credits (same ref as the verify route, so never doubled).
          await grantToolkitCredits(supabaseAdmin, paymentRow.user_id, orderId);

          if (candInfo?.email && paymentRow.user_id) {
            await sendAndLogPaymentInvoiceEmail({
              userId: paymentRow.user_id,
              recipientEmail: candInfo.email,
              studentName: candInfo.full_name || 'Student Candidate',
              receiptNumber,
              orderId,
              paymentId: paymentId || orderId,
              paidAtIso: nowIso,
              expiresAtIso,
              clientIp: 'razorpay-webhook'
            });
          }
        }

        await supabaseAdmin.from('notifications').insert({
          user_id: paymentRow.user_id,
          role: 'candidate',
          title: 'Career Toolkit Activated',
          message: `Webhook verified Rs ${STUDENT_TOTAL_PAYABLE_INR.toFixed(2)} (${ANNUAL_PASS_PLAN_NAME}). Receipt ${receiptNumber}. Verified Profile Badge, Resume Builder save and 120 RozgarX Credits unlocked for 1 year.`,
          type: 'success',
          link: '/candidate/dashboard'
        });
      }

      return NextResponse.json({ success: true, processed: eventType });
    }

    if (eventType === 'payment.failed') {
      const errDesc =
        paymentEntity?.error_description ||
        paymentEntity?.error_reason ||
        'Payment failed at Razorpay gateway.';

      if (paymentRow.status !== 'paid') {
        await supabaseAdmin
          .from('candidate_payments')
          .update({
            status: 'failed',
            payment_id: paymentId || paymentRow.payment_id,
            failure_reason: String(errDesc).slice(0, 300),
            updated_at: new Date().toISOString()
          })
          .eq('id', paymentRow.id);
      }

      return NextResponse.json({ success: true, processed: 'payment.failed' });
    }

    return NextResponse.json({ success: true, ignored: true, eventType });
  } catch (err: unknown) {
    return safeErrorResponse({
      context: 'razorpay_webhook',
      internalError: err,
      userMessage: 'Webhook processing error.',
      status: 500
    });
  }
}
