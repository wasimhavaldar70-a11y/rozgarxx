import { Company, Job, CandidateProfile, UserRole } from '../types';
import { formatWhatsAppNumber } from './pricing';

export const PAYWALL_UNLOCK_MESSAGE =
  'Activate your ₹199 + 18% GST (₹234.82) Annual Platform Access & Profile Verification Pass to unlock verified company details, ATS tools, and direct HR chat.';

/**
 * Determines whether the current viewer is allowed to see full company details,
 * addresses, HR phone numbers, WhatsApp, and Direct HR Chat.
 */
export function hasUnlockedCompanyAccess(params: {
  isLoggedIn: boolean;
  role?: UserRole | null;
  candidateProfile?: CandidateProfile | null;
}): boolean {
  const { isLoggedIn, role, candidateProfile } = params;
  if (!isLoggedIn) return false;
  if (role === 'super_admin' || role === 'employer') return true;
  if (role === 'candidate') {
    return Boolean(candidateProfile?.registrationFeePaid);
  }
  return false;
}

/**
 * Applies defense-in-depth display masking on top of server-masked API responses.
 */
export function maskJobForViewer(job: Job, unlocked: boolean): Job {
  if (unlocked && !job.isRestrictedLocked) {
    const wa = formatWhatsAppNumber(job.whatsappNumber || job.contactPhone);
    return {
      ...job,
      whatsappNumber: wa.isValid ? wa.waDigits : job.whatsappNumber,
      isRestrictedLocked: false
    };
  }

  return {
    ...job,
    employerId: '',
    companyId: `locked_${job.id}`,
    companyName: 'Verified Maharashtra Employer (Locked)',
    companyLogo: undefined,
    district: 'Maharashtra (Locked)',
    city: '',
    address: '',
    contactEmail: undefined,
    contactPhone: undefined,
    whatsappNumber: undefined,
    isRestrictedLocked: true
  };
}

export function maskCompanyForViewer(company: Company, unlocked: boolean, index = 0): Company {
  if (unlocked && !company.isRestrictedLocked) {
    return { ...company, isRestrictedLocked: false };
  }

  return {
    ...company,
    id: `locked_comp_${index + 1}`,
    employerId: '',
    name: `Verified ${company.industry || 'Maharashtra'} Employer #${index + 1}`,
    tagline: 'Register to view employer identity, address & HR contact',
    logoUrl: undefined,
    about: PAYWALL_UNLOCK_MESSAGE,
    district: 'Maharashtra (Locked)',
    city: '',
    address: '',
    pincode: '',
    website: undefined,
    contactEmail: '',
    contactPhone: '',
    isRestrictedLocked: true
  };
}
