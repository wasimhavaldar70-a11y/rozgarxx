export const ANNUAL_PASS_PLAN_NAME = 'RozgarX Career Toolkit (1 Year)';
export const CURRENT_POLICY_VERSION = '2026-12-v2';

export const SUPPORT_EMAIL = 'support@rozgarx.com';
export const LEGAL_EMAIL = 'legal@rozgarx.com';
export const GRIEVANCE_EMAIL = 'grievance@rozgarx.com';
export const SUPPORT_PHONE_DISPLAY = '1800 220 555';
export const SUPPORT_HOURS = 'Mon–Sat, 9:00 AM – 6:00 PM IST';
export const OPERATOR_ADDRESS = 'Main Road, Peth Vadgaon, Kolhapur, Maharashtra 416112, India';

export const PASS_INCLUDED_DIGITAL_TOOLS = [
  'Verified Profile Badge on your candidate profile for 1 year',
  'ATS Resume / CV Builder: save your built CV to your profile',
  'GST tax invoice and timestamped application delivery receipts',
  '120 RozgarX Credits for career tools (valid 12 months, no cash value)'
] as const;

export const CHECKOUT_CONSENT_CLAUSES = {
  noJobGuarantee:
    'No Job Guarantee: RozgarX is an online job-board technology platform, not a recruitment agency. Searching and applying for jobs is free. The optional ₹199 + 18% GST (₹234.82) Career Toolkit pays for premium digital tools only, including 120 RozgarX Credits that can be used only on RozgarX career tools (no cash value, not transferable, valid 12 months). It does not guarantee an interview or job offer and does not improve your chances of selection.',
  thirdPartyEmployers:
    'Third-Party Employers: Hiring decisions, interview scheduling, salary terms, and final job offers are made solely by the respective third-party companies.',
  refundAndPolicies:
    'Terms, Privacy & Refund Policy: I agree to the Terms of Service, Privacy Policy, and Refund Policy. Once the Career Toolkit (Verified Profile Badge, Resume Builder save) is activated it is non-refundable, except for verified duplicate transactions or technical failures.'
} as const;

const INDIAN_GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;
const UDYAM_REGEX = /^UDYAM-[A-Z]{2}-\d{2}-\d{7}$/;

const FREE_PERSONAL_DOMAINS = new Set([
  'gmail.com',
  'yahoo.com',
  'yahoo.in',
  'hotmail.com',
  'outlook.com',
  'live.com',
  'icloud.com',
  'rediffmail.com',
  'proton.me',
  'protonmail.com'
]);

export function isValidGstin(gstin?: string | null): boolean {
  if (!gstin) return false;
  return INDIAN_GSTIN_REGEX.test(gstin.trim().toUpperCase());
}

export function isValidUdyamNumber(udyam?: string | null): boolean {
  if (!udyam) return false;
  return UDYAM_REGEX.test(udyam.trim().toUpperCase());
}

export function isCorporateEmailDomain(email?: string | null): boolean {
  if (!email || !email.includes('@')) return false;
  const domain = email.trim().toLowerCase().split('@')[1] || '';
  if (!domain || !domain.includes('.')) return false;
  return !FREE_PERSONAL_DOMAINS.has(domain);
}
