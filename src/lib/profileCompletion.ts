import { CandidateProfile } from '../types';

export interface ProfileCompletionItem {
  key: string;
  label: string;
  weight: number;
  completed: boolean;
  targetTab: 'profile' | 'resume' | 'overview';
  hint: string;
}

export interface ProfileCompletionResult {
  percentage: number;
  completedWeight: number;
  totalWeight: number;
  completedCount: number;
  totalCount: number;
  items: ProfileCompletionItem[];
  missingItems: ProfileCompletionItem[];
  statusLabel: string;
}

/**
 * Dynamically computes a student's profile completion score (0-100%)
 * and breaks down exactly which fields remain missing.
 */
export function calculateProfileCompletion(profile: CandidateProfile | null | undefined): ProfileCompletionResult {
  if (!profile) {
    const defaultItems: ProfileCompletionItem[] = [
      { key: 'basic', label: 'Basic Contact Details', weight: 15, completed: false, targetTab: 'profile', hint: 'Add full name, valid email & mobile' },
      { key: 'location', label: 'District, City & Address', weight: 15, completed: false, targetTab: 'profile', hint: 'Select your Maharashtra district, city & address' },
      { key: 'photo', label: 'Profile Picture (<50KB WebP)', weight: 15, completed: false, targetTab: 'profile', hint: 'Upload a compressed WebP profile photo' },
      { key: 'resume', label: 'Uploaded Resume / CV', weight: 20, completed: false, targetTab: 'resume', hint: 'Upload your PDF/DOCX resume in Resume & CV' },
      { key: 'education', label: 'Education Details', weight: 15, completed: false, targetTab: 'profile', hint: 'Add highest qualification, degree & institute' },
      { key: 'experience', label: 'Work Experience & Salary Expectation', weight: 10, completed: false, targetTab: 'profile', hint: 'Specify fresher/experience status & expected salary' },
      { key: 'skills', label: 'Key Skills & Job Preferences', weight: 10, completed: false, targetTab: 'profile', hint: 'Add at least 2 core skills for employer matching' }
    ];
    return {
      percentage: 0,
      completedWeight: 0,
      totalWeight: 100,
      completedCount: 0,
      totalCount: defaultItems.length,
      items: defaultItems,
      missingItems: defaultItems,
      statusLabel: 'Incomplete Profile'
    };
  }

  const hasBasic = Boolean(
    profile.fullName?.trim().length >= 2 &&
    profile.email?.trim().includes('@') &&
    profile.mobile?.trim().length >= 10
  );

  const hasLocation = Boolean(
    profile.district?.trim().length >= 2 &&
    profile.city?.trim().length >= 2 &&
    profile.address?.trim().length >= 3
  );

  const hasPhoto = Boolean(profile.profilePhoto && profile.profilePhoto.trim().length > 0);

  const hasResume = Boolean(
    (profile.resumeUrl && profile.resumeUrl.trim().length > 0) ||
    (profile.resumeFileName && profile.resumeFileName.trim().length > 0)
  );

  const hasEducation = Boolean(
    profile.education?.highestQualification?.trim().length > 0 &&
    (
      (profile.education?.degreeName?.trim().length ?? 0) >= 2 ||
      (profile.education?.institute?.trim().length ?? 0) >= 2
    )
  );

  const hasExperience = Boolean(
    profile.experience &&
    (
      (profile.experience.expectedSalary ?? 0) > 0 ||
      Boolean(profile.experience.designation?.trim()) ||
      profile.experience.totalExperienceYears > 0 ||
      (profile.experience.isFresher && Boolean(profile.resumeSummary?.trim()))
    )
  );

  const hasSkills = Boolean(
    Array.isArray(profile.skills) &&
    profile.skills.filter(s => s.trim().length > 0).length >= 2
  );

  const items: ProfileCompletionItem[] = [
    {
      key: 'basic',
      label: 'Basic Contact Details',
      weight: 15,
      completed: hasBasic,
      targetTab: 'profile',
      hint: 'Verify full name, email & 10-digit mobile'
    },
    {
      key: 'location',
      label: 'District, City & Address',
      weight: 15,
      completed: hasLocation,
      targetTab: 'profile',
      hint: 'Complete your Maharashtra district, city & local address'
    },
    {
      key: 'photo',
      label: 'Profile Picture (<50KB WebP)',
      weight: 15,
      completed: hasPhoto,
      targetTab: 'profile',
      hint: 'Upload a profile picture (auto-converted to <50KB WebP)'
    },
    {
      key: 'resume',
      label: 'Resume / CV Uploaded',
      weight: 20,
      completed: hasResume,
      targetTab: 'resume',
      hint: 'Upload your PDF/DOC/DOCX resume in the Resume & CV section'
    },
    {
      key: 'education',
      label: 'Education Details',
      weight: 15,
      completed: hasEducation,
      targetTab: 'profile',
      hint: 'Enter your degree/stream and college/institute name'
    },
    {
      key: 'experience',
      label: 'Experience & Expected Salary',
      weight: 10,
      completed: hasExperience,
      targetTab: 'profile',
      hint: 'Set expected monthly salary or work experience role'
    },
    {
      key: 'skills',
      label: 'Core Skills (2+ Skills)',
      weight: 10,
      completed: hasSkills,
      targetTab: 'profile',
      hint: 'Add at least 2 relevant job skills'
    }
  ];

  const totalWeight = items.reduce((acc, item) => acc + item.weight, 0);
  const completedWeight = items.reduce((acc, item) => acc + (item.completed ? item.weight : 0), 0);
  const percentage = Math.min(100, Math.round((completedWeight / totalWeight) * 100));
  const missingItems = items.filter((item) => !item.completed);
  const completedCount = items.length - missingItems.length;

  let statusLabel = 'Needs Attention';
  if (percentage >= 95) statusLabel = 'All-Star Profile';
  else if (percentage >= 75) statusLabel = 'Employer Ready';
  else if (percentage >= 50) statusLabel = 'Good Progress';

  return {
    percentage,
    completedWeight,
    totalWeight,
    completedCount,
    totalCount: items.length,
    items,
    missingItems,
    statusLabel
  };
}
