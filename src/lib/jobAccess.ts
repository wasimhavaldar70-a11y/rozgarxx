import { Company, Job, CandidateProfile, UserRole } from '../types';
import { formatWhatsAppNumber } from './pricing';

/**
 * Access model (Dec 2026):
 * - Browsing, company details, HR contacts and applying are FREE for any logged-in user.
 * - Anonymous visitors see jobs with company/contact details masked (sign up free to view).
 * - The optional ₹199 + GST "Career Toolkit" unlocks premium tools only
 *   (Verified Profile Badge, Resume Builder save-to-profile).
 *   It is never required to see jobs or apply.
 */
export const SIGNUP_UNLOCK_MESSAGE =
  'Create a free account to see the company name, location and HR contact details. Applying is free.';

/** @deprecated kept for backwards compatibility; same value as SIGNUP_UNLOCK_MESSAGE */
export const PAYWALL_UNLOCK_MESSAGE = SIGNUP_UNLOCK_MESSAGE;

export const TOOLKIT_UPSELL_MESSAGE =
  'Optional Career Toolkit (₹199 + 18% GST): Verified Profile Badge and Resume Builder save-to-profile for 1 year. Not required to apply or to chat with HR.';

/**
 * Whether the viewer may see full company details, addresses, HR phone numbers and WhatsApp.
 * Free for every logged-in, non-suspended user.
 */
export function hasUnlockedCompanyAccess(params: {
  isLoggedIn: boolean;
  role?: UserRole | null;
  candidateProfile?: CandidateProfile | null;
}): boolean {
  const { isLoggedIn, role, candidateProfile } = params;
  if (!isLoggedIn) return false;
  if (role === 'candidate' && candidateProfile?.isSuspended) return false;
  return true;
}

/**
 * Whether a candidate holds an active (paid, unexpired) optional Career Toolkit.
 */
export function hasActiveCareerToolkit(candidateProfile?: CandidateProfile | null): boolean {
  if (!candidateProfile?.registrationFeePaid) return false;
  const expiresAt = candidateProfile.registrationExpiresAt;
  if (expiresAt && new Date(expiresAt).getTime() <= Date.now()) return false;
  return true;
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
    companyName: 'Verified Maharashtra Employer (sign up free to view)',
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
    tagline: 'Sign up free to view employer name, address & HR contact',
    logoUrl: undefined,
    about: SIGNUP_UNLOCK_MESSAGE,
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
