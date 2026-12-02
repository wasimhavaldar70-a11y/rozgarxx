import { getSupabaseAdmin } from './otpServer';
import {
  ANNUAL_PASS_PLAN_NAME,
  PASS_INCLUDED_DIGITAL_TOOLS,
  SUPPORT_EMAIL,
  SUPPORT_PHONE_DISPLAY,
  SUPPORT_HOURS,
  OPERATOR_ADDRESS
} from './legalCompliance';
import { STUDENT_BASE_FEE_INR, GST_RATE_PERCENT, STUDENT_GST_AMOUNT_INR, STUDENT_TOTAL_PAYABLE_INR } from './pricing';

interface DispatchEmailParams {
  userId?: string | null;
  recipientEmail: string;
  emailType:
    | 'payment_invoice_receipt'
    | 'job_application_confirmation'
    | 'kyc_submission_receipt'
    | 'welcome_pass_activation';
  subject: string;
  referenceId?: string | null;
  clientIp?: string | null;
  payloadSnapshot: Record<string, unknown>;
  htmlBody: string;
}

async function dispatchAndRecordEmail(params: DispatchEmailParams) {
  const supabaseAdmin = getSupabaseAdmin();
  const resendApiKey = process.env.RESEND_API_KEY?.trim() || '';
  const fromAddress = process.env.EMAIL_FROM?.trim() || `RozgarX Support <${SUPPORT_EMAIL}>`;

  let deliveryStatus = 'recorded_receipt';
  let provider = 'internal_ledger';
  let providerMessageId: string | null = null;

  if (resendApiKey) {
    try {
      const resp = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendApiKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          from: fromAddress,
          to: [params.recipientEmail],
          subject: params.subject,
          html: params.htmlBody
        })
      });
      const json = await resp.json().catch(() => null);
      if (resp.ok && json?.id) {
        deliveryStatus = 'sent';
        provider = 'resend';
        providerMessageId = String(json.id);
      } else {
        deliveryStatus = 'provider_fallback_recorded';
        provider = 'resend_attempted';
      }
    } catch {
      deliveryStatus = 'provider_fallback_recorded';
      provider = 'resend_attempted';
    }
  }

  const { data: logged } = await supabaseAdmin
    .from('email_delivery_logs')
    .insert({
      user_id: params.userId || null,
      recipient_email: params.recipientEmail,
      email_type: params.emailType,
      subject: params.subject,
      reference_id: params.referenceId || null,
      delivery_status: deliveryStatus,
      provider,
      provider_message_id: providerMessageId,
      client_ip: params.clientIp || null,
      payload_snapshot: params.payloadSnapshot,
      html_preview: params.htmlBody,
      sent_at: new Date().toISOString()
    })
    .select('id, delivery_status, provider, reference_id, sent_at')
    .single();

  return logged;
}

export async function sendAndLogPaymentInvoiceEmail(params: {
  userId: string;
  recipientEmail: string;
  studentName: string;
  receiptNumber: string;
  orderId: string;
  paymentId: string;
  paidAtIso: string;
  expiresAtIso: string;
  clientIp?: string;
}) {
  const toolsHtml = PASS_INCLUDED_DIGITAL_TOOLS.map((t) => `<li>${t}</li>`).join('');
  const htmlBody = `
    <div style="font-family:Arial,sans-serif;max-width:640px;margin:0 auto;padding:24px;border:1px solid #e2e8f0;border-radius:12px;">
      <h2 style="color:#1e293b;margin:0 0 8px;">RozgarX Payment Invoice &amp; Proof of Service Activation</h2>
      <p style="color:#475569;font-size:14px;">Hello ${params.studentName}, your <strong>${ANNUAL_PASS_PLAN_NAME}</strong> is active immediately.</p>
      <table style="width:100%;border-collapse:collapse;margin:16px 0;font-size:13px;">
        <tr><td style="padding:6px 0;color:#64748b;">Invoice / Receipt No:</td><td style="font-weight:700;">${params.receiptNumber}</td></tr>
        <tr><td style="padding:6px 0;color:#64748b;">Order / Payment ID:</td><td>${params.orderId} / ${params.paymentId}</td></tr>
        <tr><td style="padding:6px 0;color:#64748b;">Activated At:</td><td>${params.paidAtIso}</td></tr>
        <tr><td style="padding:6px 0;color:#64748b;">Valid Until (1 Year):</td><td>${params.expiresAtIso}</td></tr>
        <tr><td style="padding:6px 0;color:#64748b;">Client Consent IP:</td><td>${params.clientIp || 'Recorded on server'}</td></tr>
        <tr><td style="padding:6px 0;color:#64748b;">Career Toolkit Base Fee:</td><td>INR ${STUDENT_BASE_FEE_INR.toFixed(2)}</td></tr>
        <tr><td style="padding:6px 0;color:#64748b;">GST (${GST_RATE_PERCENT}%):</td><td>INR ${STUDENT_GST_AMOUNT_INR.toFixed(2)}</td></tr>
        <tr><td style="padding:8px 0;font-weight:700;border-top:1px solid #cbd5e1;">Total Paid:</td><td style="padding:8px 0;font-weight:700;border-top:1px solid #cbd5e1;">INR ${STUDENT_TOTAL_PAYABLE_INR.toFixed(2)}</td></tr>
      </table>
      <p style="font-size:13px;font-weight:700;color:#0f172a;">Digital Services Delivered Immediately:</p>
      <ul style="font-size:13px;color:#334155;">${toolsHtml}</ul>
      <p style="font-size:12px;color:#64748b;margin-top:16px;">
        Disclaimer: RozgarX is an online job-board technology platform, not a recruitment agency. Hiring decisions are made solely by third-party employers. Searching and applying for jobs on RozgarX is free; this invoice is for the optional Career Toolkit only. Once activated, the toolkit is non-refundable except for verified duplicate payments or technical failures.<br/>
        Support: ${SUPPORT_EMAIL} | Helpline: ${SUPPORT_PHONE_DISPLAY} (${SUPPORT_HOURS}) | ${OPERATOR_ADDRESS}
      </p>
    </div>
  `.trim();

  return dispatchAndRecordEmail({
    userId: params.userId,
    recipientEmail: params.recipientEmail,
    emailType: 'payment_invoice_receipt',
    subject: `RozgarX Tax Invoice ${params.receiptNumber} - ${ANNUAL_PASS_PLAN_NAME} Activated`,
    referenceId: params.receiptNumber,
    clientIp: params.clientIp,
    payloadSnapshot: {
      receiptNumber: params.receiptNumber,
      orderId: params.orderId,
      paymentId: params.paymentId,
      plan: ANNUAL_PASS_PLAN_NAME,
      baseAmount: STUDENT_BASE_FEE_INR,
      gstAmount: STUDENT_GST_AMOUNT_INR,
      totalPaid: STUDENT_TOTAL_PAYABLE_INR,
      paidAtIso: params.paidAtIso,
      expiresAtIso: params.expiresAtIso,
      digitalToolsDelivered: PASS_INCLUDED_DIGITAL_TOOLS
    },
    htmlBody
  });
}

export async function sendAndLogJobApplicationConfirmationEmail(params: {
  userId: string;
  recipientEmail: string;
  studentName: string;
  applicationId: string;
  jobId: string;
  jobTitle: string;
  companyName: string;
  appliedAtIso: string;
  clientIp?: string;
}) {
  const htmlBody = `
    <div style="font-family:Arial,sans-serif;max-width:640px;margin:0 auto;padding:24px;border:1px solid #e2e8f0;border-radius:12px;">
      <h2 style="color:#1e293b;margin:0 0 8px;">RozgarX Job Application Delivered</h2>
      <p style="color:#475569;font-size:14px;">Hello ${params.studentName}, your application has been recorded and delivered to the employer.</p>
      <table style="width:100%;border-collapse:collapse;margin:16px 0;font-size:13px;">
        <tr><td style="padding:6px 0;color:#64748b;">Confirmation Ref:</td><td style="font-weight:700;">${params.applicationId}</td></tr>
        <tr><td style="padding:6px 0;color:#64748b;">Position:</td><td>${params.jobTitle}</td></tr>
        <tr><td style="padding:6px 0;color:#64748b;">Verified Employer:</td><td>${params.companyName}</td></tr>
        <tr><td style="padding:6px 0;color:#64748b;">Submitted At:</td><td>${params.appliedAtIso}</td></tr>
      </table>
      <p style="font-size:12px;color:#64748b;">
        Note: Hiring decisions and interview schedules are determined independently by ${params.companyName}.<br/>
        Support: ${SUPPORT_EMAIL} | Helpline: ${SUPPORT_PHONE_DISPLAY} (${SUPPORT_HOURS})
      </p>
    </div>
  `.trim();

  return dispatchAndRecordEmail({
    userId: params.userId,
    recipientEmail: params.recipientEmail,
    emailType: 'job_application_confirmation',
    subject: `Application Confirmed: ${params.jobTitle} at ${params.companyName}`,
    referenceId: params.applicationId,
    clientIp: params.clientIp,
    payloadSnapshot: {
      applicationId: params.applicationId,
      jobId: params.jobId,
      jobTitle: params.jobTitle,
      companyName: params.companyName,
      appliedAtIso: params.appliedAtIso
    },
    htmlBody
  });
}
