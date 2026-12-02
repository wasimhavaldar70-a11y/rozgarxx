import assert from 'node:assert/strict';
import test from 'node:test';
import {
  STUDENT_BASE_FEE_INR,
  GST_RATE_PERCENT,
  STUDENT_GST_AMOUNT_INR,
  STUDENT_TOTAL_PAYABLE_INR,
  STUDENT_TOTAL_PAISE,
  getStudentRegistrationFeeBreakdown,
  formatWhatsAppNumber,
  generateReceiptNumber
} from './pricing';
import { calculateProfileCompletion } from './profileCompletion';
import {
  hasUnlockedCompanyAccess,
  hasActiveCareerToolkit,
  maskJobForViewer,
  maskCompanyForViewer,
  PAYWALL_UNLOCK_MESSAGE
} from './jobAccess';
import { validateSourceImageFile } from './imageCompression';
import {
  ANNUAL_PASS_PLAN_NAME,
  PASS_INCLUDED_DIGITAL_TOOLS,
  CHECKOUT_CONSENT_CLAUSES,
  SUPPORT_EMAIL,
  SUPPORT_PHONE_DISPLAY,
  isValidGstin,
  isValidUdyamNumber,
  isCorporateEmailDomain
} from './legalConstants';
import { CreateJobSchema, CheckoutConsentSchema } from './validation';
import { CandidateProfile, Company, Job } from '../types';

test('GST registration fee calculation equals Rs 199 + 18% GST = Rs 234.82', () => {
  const breakdown = getStudentRegistrationFeeBreakdown();
  assert.equal(STUDENT_BASE_FEE_INR, 199);
  assert.equal(GST_RATE_PERCENT, 18);
  assert.equal(STUDENT_GST_AMOUNT_INR, 35.82);
  assert.equal(STUDENT_TOTAL_PAYABLE_INR, 234.82);
  assert.equal(STUDENT_TOTAL_PAISE, 23482);
  assert.equal(breakdown.totalAmount, 234.82);
  assert.match(generateReceiptNumber('pay_1234abcd'), /^RZX-\d{8}-/);
});

test('WhatsApp phone formatting produces valid international digits for Indian mobile numbers', () => {
  const tenDigit = formatWhatsAppNumber('9822012345');
  assert.equal(tenDigit.isValid, true);
  assert.equal(tenDigit.waDigits, '919822012345');

  const plusNineOne = formatWhatsAppNumber('+91 98220 12345');
  assert.equal(plusNineOne.isValid, true);
  assert.equal(plusNineOne.waDigits, '919822012345');

  const zeroPrefixed = formatWhatsAppNumber('09822012345');
  assert.equal(zeroPrefixed.isValid, true);
  assert.equal(zeroPrefixed.waDigits, '919822012345');

  const invalid = formatWhatsAppNumber('123');
  assert.equal(invalid.isValid, false);
});

test('Dynamic profile completion percentage updates as profile fields, photo, CV & skills are added', () => {
  assert.equal(calculateProfileCompletion(null).percentage, 0);

  const partialProfile: CandidateProfile = {
    id: 'cand-1',
    userId: 'user-1',
    fullName: 'Aarav Kulkarni',
    email: 'aarav@example.com',
    mobile: '9876543210',
    address: '',
    district: 'Pune',
    city: '',
    pincode: '',
    education: {
      id: 'edu-1',
      highestQualification: 'Graduate',
      degreeName: '',
      institute: '',
      passingYear: ''
    },
    experience: {
      id: 'exp-1',
      isFresher: true,
      totalExperienceYears: 0,
      expectedSalary: 0
    },
    skills: [],
    languagesKnown: ['Marathi'],
    preferredJobRoles: [],
    preferredDistricts: ['Pune'],
    isDiscoverable: true,
    phoneVerified: true,
    registrationFeePaid: false,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };

  const initial = calculateProfileCompletion(partialProfile);
  assert.equal(initial.percentage, 15); // only basic contact complete
  assert.equal(initial.missingItems.length, 6);

  const enriched: CandidateProfile = {
    ...partialProfile,
    city: 'Pune City',
    address: 'Kothrud',
    profilePhoto: 'https://example.supabase.co/storage/v1/object/sign/student-profiles/cand-1/profile.webp',
    resumeUrl: 'cand-1/cv.pdf',
    resumeFileName: 'Aarav_Resume.pdf',
    education: {
      ...partialProfile.education,
      degreeName: 'B.E. Computer',
      institute: 'COEP',
      passingYear: '2025'
    },
    experience: {
      ...partialProfile.experience,
      expectedSalary: 30000
    },
    skills: ['TypeScript', 'React', 'PostgreSQL']
  };

  const complete = calculateProfileCompletion(enriched);
  assert.equal(complete.percentage, 100);
  assert.equal(complete.missingItems.length, 0);
});

test('Restricted company info & WhatsApp contacts remain redacted for unregistered & unpaid students', () => {
  const sampleJob: Job = {
    id: '00000000-0000-4000-8000-000000000010',
    employerId: 'emp-1',
    companyId: 'comp-1',
    companyName: 'Apex Auto Components Pvt Ltd',
    title: 'CNC Machine Operator',
    category: 'Manufacturing',
    description: 'Operate CNC lathe machines cleanly.',
    responsibilities: ['Run CNC schedules'],
    requiredSkills: ['CNC', 'Blueprint Reading'],
    educationRequirement: 'ITI',
    experienceMinYears: 1,
    experienceMaxYears: 3,
    salaryMin: 18000,
    salaryMax: 25000,
    salaryType: 'Per Month',
    vacancies: 5,
    jobType: 'Full Time',
    workMode: 'Office',
    district: 'Pune',
    city: 'Chakan MIDC',
    address: 'Plot B-14, Chakan Phase 2, Pune',
    contactEmail: 'hr@apexauto.demo',
    contactPhone: '9822011223',
    status: 'approved',
    companyVerified: true,
    applicationDeadline: '2026-12-31',
    isFeatured: true,
    viewCount: 10,
    applicationCount: 2,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };

  assert.equal(hasUnlockedCompanyAccess({ isLoggedIn: false }), false);
  // Free access model: any logged-in, non-suspended candidate sees full details without paying
  assert.equal(
    hasUnlockedCompanyAccess({
      isLoggedIn: true,
      role: 'candidate',
      candidateProfile: { registrationFeePaid: false } as CandidateProfile
    }),
    true
  );
  assert.equal(
    hasUnlockedCompanyAccess({
      isLoggedIn: true,
      role: 'candidate',
      candidateProfile: { registrationFeePaid: false, isSuspended: true } as CandidateProfile
    }),
    false
  );
  // Optional Career Toolkit: paid and unexpired only
  assert.equal(hasActiveCareerToolkit({ registrationFeePaid: false } as CandidateProfile), false);
  assert.equal(
    hasActiveCareerToolkit({ registrationFeePaid: true, registrationExpiresAt: '2000-01-01T00:00:00Z' } as CandidateProfile),
    false
  );
  assert.equal(
    hasActiveCareerToolkit({ registrationFeePaid: true, registrationExpiresAt: '2999-01-01T00:00:00Z' } as CandidateProfile),
    true
  );
  assert.equal(
    hasUnlockedCompanyAccess({
      isLoggedIn: true,
      role: 'candidate',
      candidateProfile: { registrationFeePaid: true } as CandidateProfile
    }),
    true
  );

  const lockedJob = maskJobForViewer(sampleJob, false);
  assert.equal(lockedJob.isRestrictedLocked, true);
  assert.equal(lockedJob.title, 'CNC Machine Operator');
  assert.equal(lockedJob.salaryMin, 18000);
  assert.deepEqual(lockedJob.requiredSkills, ['CNC', 'Blueprint Reading']);
  assert.notEqual(lockedJob.companyName, 'Apex Auto Components Pvt Ltd');
  assert.equal(lockedJob.address, '');
  assert.equal(lockedJob.city, '');
  assert.equal(lockedJob.contactPhone, undefined);
  assert.equal(lockedJob.whatsappNumber, undefined);

  const unlockedJob = maskJobForViewer(sampleJob, true);
  assert.equal(unlockedJob.isRestrictedLocked, false);
  assert.equal(unlockedJob.companyName, 'Apex Auto Components Pvt Ltd');
  assert.equal(unlockedJob.address, 'Plot B-14, Chakan Phase 2, Pune');
  assert.equal(unlockedJob.whatsappNumber, '919822011223');

  const sampleComp: Company = {
    id: 'comp-1',
    employerId: 'emp-1',
    name: 'Apex Auto Components Pvt Ltd',
    about: 'Precision OEM unit',
    industry: 'Manufacturing',
    companyType: 'Private Limited',
    companySize: '50-200',
    district: 'Pune',
    city: 'Chakan',
    address: 'Plot B-14, Chakan',
    pincode: '410501',
    contactEmail: 'hr@apexauto.demo',
    contactPhone: '9822011223',
    verificationStatus: 'Verified',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
  const lockedComp = maskCompanyForViewer(sampleComp, false, 0);
  assert.equal(lockedComp.isRestrictedLocked, true);
  assert.equal(lockedComp.address, '');
  assert.equal(lockedComp.contactPhone, '');
  assert.equal(lockedComp.about, PAYWALL_UNLOCK_MESSAGE);
});

test('Profile picture source validator rejects invalid mime types cleanly', () => {
  const pdfFile = new File(['%PDF-1.4'], 'cv.pdf', { type: 'application/pdf' });
  assert.ok(validateSourceImageFile(pdfFile));

  const webpFile = new File([Buffer.from('RIFF\x00\x00\x00\x00WEBP')], 'photo.webp', {
    type: 'image/webp'
  });
  assert.equal(validateSourceImageFile(webpFile), null);
});

test('Legal compliance: Annual Pass rebrand, KYC validators, 15-30d expiry & consent schemas', () => {
  assert.equal(ANNUAL_PASS_PLAN_NAME, 'RozgarX Career Toolkit (1 Year)');
  assert.equal(PASS_INCLUDED_DIGITAL_TOOLS.length, 4);
  assert.ok(PASS_INCLUDED_DIGITAL_TOOLS.some(t => t.includes('no cash value')));
  assert.ok(CHECKOUT_CONSENT_CLAUSES.noJobGuarantee.includes('no cash value'));
  assert.ok(CHECKOUT_CONSENT_CLAUSES.noJobGuarantee.includes('does not guarantee'));
  assert.ok(CHECKOUT_CONSENT_CLAUSES.thirdPartyEmployers.includes('third-party'));
  assert.ok(CHECKOUT_CONSENT_CLAUSES.refundAndPolicies.includes('non-refundable'));
  assert.equal(SUPPORT_EMAIL, 'support@rozgarx.com');
  assert.equal(SUPPORT_PHONE_DISPLAY, '1800 220 555');

  assert.equal(isValidGstin('27AABCA1234B1Z5'), true);
  assert.equal(isValidGstin('INVALID_GST'), false);
  assert.equal(isValidUdyamNumber('UDYAM-MH-15-0012345'), true);
  assert.equal(isValidUdyamNumber('UDYAM-123'), false);
  assert.equal(isCorporateEmailDomain('hr@apexauto.com'), true);
  assert.equal(isCorporateEmailDomain('hr@gmail.com'), false);

  assert.equal(
    CheckoutConsentSchema.safeParse({
      noJobGuarantee: true,
      thirdPartyEmployers: true,
      refundAndPolicies: false
    }).success,
    false
  );
  assert.equal(
    CheckoutConsentSchema.safeParse({
      noJobGuarantee: true,
      thirdPartyEmployers: true,
      refundAndPolicies: true
    }).success,
    true
  );

  const baseJob = {
    title: 'CNC Operator',
    category: 'Manufacturing',
    description: 'Operate precision CNC machine safely.',
    salaryMin: 18000,
    salaryMax: 25000
  };
  assert.equal(CreateJobSchema.safeParse({ ...baseJob, validityDays: 14 }).success, false);
  assert.equal(CreateJobSchema.safeParse({ ...baseJob, validityDays: 31 }).success, false);
  assert.equal(CreateJobSchema.safeParse({ ...baseJob, validityDays: 15 }).success, true);
  assert.equal(CreateJobSchema.safeParse({ ...baseJob, validityDays: 30 }).success, true);
});
