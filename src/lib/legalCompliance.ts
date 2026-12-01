import { getSupabaseAdmin, sha256 } from './otpServer';
import {
  ANNUAL_PASS_PLAN_NAME,
  CURRENT_POLICY_VERSION,
  SUPPORT_EMAIL,
  LEGAL_EMAIL,
  GRIEVANCE_EMAIL,
  SUPPORT_PHONE_DISPLAY,
  SUPPORT_HOURS,
  OPERATOR_ADDRESS,
  PASS_INCLUDED_DIGITAL_TOOLS,
  CHECKOUT_CONSENT_CLAUSES,
  isValidGstin,
  isValidUdyamNumber,
  isCorporateEmailDomain
} from './legalConstants';

export {
  ANNUAL_PASS_PLAN_NAME,
  CURRENT_POLICY_VERSION,
  SUPPORT_EMAIL,
  LEGAL_EMAIL,
  GRIEVANCE_EMAIL,
  SUPPORT_PHONE_DISPLAY,
  SUPPORT_HOURS,
  OPERATOR_ADDRESS,
  PASS_INCLUDED_DIGITAL_TOOLS,
  CHECKOUT_CONSENT_CLAUSES,
  isValidGstin,
  isValidUdyamNumber,
  isCorporateEmailDomain
};

export function extractClientIp(headers: Headers): string {
  const xff = headers.get('x-forwarded-for');
  if (xff) {
    const first = xff.split(',')[0]?.trim();
    if (first) return first.slice(0, 64);
  }
  const realIp = headers.get('x-real-ip')?.trim();
  if (realIp) return realIp.slice(0, 64);
  const cfIp = headers.get('cf-connecting-ip')?.trim();
  if (cfIp) return cfIp.slice(0, 64);
  return '127.0.0.1';
}

export async function recordConsentAuditLog(params: {
  userId?: string | null;
  role: 'candidate' | 'employer' | 'super_admin';
  acceptedTerms: boolean;
  acceptedPrivacy: boolean;
  acceptedRefundPolicy: boolean;
  acceptedNonGuarantee: boolean;
  acceptedThirdPartyEmployers: boolean;
  consentContext: 'registration' | 'checkout_payment' | 'employer_signup';
  paymentOrderId?: string | null;
  headers: Headers;
}) {
  const supabaseAdmin = getSupabaseAdmin();
  const ipAddress = extractClientIp(params.headers);
  const ipHash = sha256(ipAddress);
  const userAgent = (params.headers.get('user-agent') || 'unknown').slice(0, 500);

  const { data, error } = await supabaseAdmin
    .from('legal_acceptances')
    .insert({
      user_id: params.userId || null,
      role: params.role,
      policy_version: CURRENT_POLICY_VERSION,
      accepted_terms: params.acceptedTerms,
      accepted_privacy: params.acceptedPrivacy,
      accepted_refund_policy: params.acceptedRefundPolicy,
      accepted_non_guarantee: params.acceptedNonGuarantee,
      accepted_third_party_employers: params.acceptedThirdPartyEmployers,
      consent_context: params.consentContext,
      payment_order_id: params.paymentOrderId || null,
      ip_address: ipAddress,
      ip_hash: ipHash,
      user_agent: userAgent,
      consent_texts: CHECKOUT_CONSENT_CLAUSES,
      accepted_at: new Date().toISOString()
    })
    .select('id, accepted_at, ip_address, policy_version')
    .single();

  if (error) {
    console.error('[LegalAudit] Consent insert failed:', error.message);
    return null;
  }
  return data;
}
