/**
 * RozgarX Credits: closed-loop, tools-only credits.
 *
 * Rules (also shown to candidates):
 *  - Credits can only be used on RozgarX's own career tools listed below.
 *  - They have no cash value, cannot be transferred, withdrawn or exchanged.
 *  - They never affect hiring: searching, seeing employers, applying and
 *    HR chat are always free and never cost credits.
 *  - Toolkit credits expire 12 months after purchase.
 */

import type { CandidateProfile } from '../types';

export const SIGNUP_BONUS_CREDITS = 20;
export const TOOLKIT_CREDITS = 120;
export const CREDIT_VALIDITY_DAYS = 365;

export type CreditToolId = 'ats_check' | 'resume_review' | 'resume_translate' | 'mock_interview';

export interface CreditTool {
  id: CreditToolId;
  name: string;
  description: string;
  cost: number;
  /** Uses AI (Gemini). If the AI call fails the credits are refunded. */
  usesAi: boolean;
}

export const CREDIT_TOOLS: CreditTool[] = [
  {
    id: 'ats_check',
    name: 'ATS score check',
    description: 'See how well your resume matches a job: matched and missing keywords, plus quick fixes.',
    cost: 10,
    usesAi: false
  },
  {
    id: 'resume_review',
    name: 'AI resume review',
    description: 'Get specific suggestions to make your resume clearer and stronger for Maharashtra employers.',
    cost: 20,
    usesAi: true
  },
  {
    id: 'resume_translate',
    name: 'Resume in Marathi or Hindi',
    description: 'Translate your resume summary into मराठी or हिंदी for local employers.',
    cost: 15,
    usesAi: true
  },
  {
    id: 'mock_interview',
    name: 'Mock interview questions',
    description: 'Practice 8 likely interview questions for your role, with tips on how to answer.',
    cost: 25,
    usesAi: true
  }
];

export const CREDIT_RULES = [
  'Credits work only on RozgarX career tools. They have no cash value and cannot be transferred or withdrawn.',
  'Applying for jobs, seeing employer details and HR chat are always free. Credits never affect hiring decisions.',
  'Toolkit credits are valid for 12 months from purchase. Credits that expire soonest are used first.',
  'If an AI tool fails to give you a result, your credits are refunded automatically.'
];

export function getCreditTool(id: string): CreditTool | undefined {
  return CREDIT_TOOLS.find(t => t.id === id);
}

/* -------------------------------------------------------------------------- */
/* Balance (FIFO). Mirrors public.candidate_credit_balance() in migration 013. */
/* -------------------------------------------------------------------------- */
export interface CreditLedgerEntry {
  id?: string;
  delta: number;
  kind: 'grant' | 'spend' | 'refund';
  reason: string;
  ref?: string;
  expiresAt?: string | null;
  createdAt: string;
}

interface Bucket {
  amount: number;
  expiresAt: number | null;
}

export function computeCreditBalance(
  entries: CreditLedgerEntry[],
  at: Date = new Date()
): { balance: number; nextExpiry: { amount: number; expiresAt: string } | null } {
  const atMs = at.getTime();
  const sorted = [...entries]
    .filter(e => new Date(e.createdAt).getTime() <= atMs)
    .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());

  let buckets: Bucket[] = [];
  for (const e of sorted) {
    if (e.delta > 0) {
      buckets.push({ amount: e.delta, expiresAt: e.expiresAt ? new Date(e.expiresAt).getTime() : null });
      continue;
    }
    const spentAt = new Date(e.createdAt).getTime();
    let need = -e.delta;
    buckets = buckets
      .filter(b => b.expiresAt === null || b.expiresAt > spentAt)
      .sort((a, b) => (a.expiresAt ?? Infinity) - (b.expiresAt ?? Infinity));
    const next: Bucket[] = [];
    for (const b of buckets) {
      const take = Math.min(need, b.amount);
      need -= take;
      if (b.amount - take > 0) next.push({ amount: b.amount - take, expiresAt: b.expiresAt });
    }
    buckets = next;
  }

  const live = buckets.filter(b => b.expiresAt === null || b.expiresAt > atMs);
  const balance = live.reduce((sum, b) => sum + b.amount, 0);
  const expiring = live
    .filter(b => b.expiresAt !== null)
    .sort((a, b) => (a.expiresAt as number) - (b.expiresAt as number))[0];
  return {
    balance,
    nextExpiry: expiring ? { amount: expiring.amount, expiresAt: new Date(expiring.expiresAt as number).toISOString() } : null
  };
}

/* -------------------------------------------------------------------------- */
/* Resume text from a profile (the candidate can edit it before running tools) */
/* -------------------------------------------------------------------------- */
export function buildResumeText(profile: Partial<CandidateProfile> | null | undefined): string {
  if (!profile) return '';
  const lines: string[] = [];
  if (profile.fullName) lines.push(profile.fullName);
  const place = [profile.city, profile.district].filter(Boolean).join(', ');
  if (place) lines.push(`Location: ${place}, Maharashtra`);
  if (profile.resumeSummary) lines.push('', 'Summary', profile.resumeSummary);
  const edu = profile.education;
  if (edu && (edu.highestQualification || edu.degreeName)) {
    lines.push(
      '',
      'Education',
      [edu.highestQualification, edu.degreeName, edu.institute, edu.passingYear].filter(Boolean).join(' · ')
    );
  }
  const exp = profile.experience;
  if (exp) {
    lines.push('', 'Experience');
    if (exp.isFresher) lines.push('Fresher');
    else
      lines.push(
        [exp.designation, exp.currentCompany || exp.previousCompany, exp.totalExperienceYears ? `${exp.totalExperienceYears} years` : '']
          .filter(Boolean)
          .join(' · ')
      );
  }
  if (profile.skills?.length) lines.push('', 'Skills', profile.skills.join(', '));
  if (profile.languagesKnown?.length) lines.push('', 'Languages', profile.languagesKnown.join(', '));
  if (profile.preferredJobRoles?.length) lines.push('', 'Looking for', profile.preferredJobRoles.join(', '));
  return lines.join('\n').trim();
}

/* -------------------------------------------------------------------------- */
/* ATS check: deterministic keyword + structure analysis (no AI needed)       */
/* -------------------------------------------------------------------------- */
const STOPWORDS = new Set(
  (
    'a an the and or for with to of in on at by from as is are be will we you your our this that it its who what ' +
    'job role work working candidate candidates required requirement requirements must should can able good ' +
    'experience years year preferred skills skill knowledge strong excellent team company salary month per ' +
    'maharashtra india apply location full time part shift day days etc also have has need looking'
  ).split(/\s+/)
);

function tokenize(text: string): string[] {
  return (text.toLowerCase().match(/[a-z][a-z0-9+#.\-/]{1,}/g) || [])
    .map(w => w.replace(/[.\-/]+$/g, ''))
    .filter(w => w.length > 2 && !STOPWORDS.has(w));
}

export interface AtsResult {
  score: number;
  matched: string[];
  missing: string[];
  checks: { label: string; ok: boolean; tip: string }[];
}

export function runAtsCheck(resumeText: string, jobText: string): AtsResult {
  const resumeTokens = new Set(tokenize(resumeText));
  const freq = new Map<string, number>();
  for (const t of tokenize(jobText)) freq.set(t, (freq.get(t) || 0) + 1);
  const keywords = [...freq.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 20)
    .map(([w]) => w);

  const matched = keywords.filter(k => resumeTokens.has(k));
  const missing = keywords.filter(k => !resumeTokens.has(k));
  const keywordScore = keywords.length ? matched.length / keywords.length : 0;

  const lower = resumeText.toLowerCase();
  const wordCount = resumeText.trim().split(/\s+/).filter(Boolean).length;
  const checks = [
    {
      label: 'Has a skills section',
      ok: /\bskills?\b/.test(lower),
      tip: 'Add a "Skills" line listing tools and machines you can use.'
    },
    {
      label: 'Has education details',
      ok: /\b(education|ssc|hsc|iti|diploma|degree|b\.?com|b\.?sc|b\.?e|bachelor|10th|12th)\b/.test(lower),
      tip: 'Add your highest qualification, institute and passing year.'
    },
    {
      label: 'Has experience or fresher status',
      ok: /\b(experience|fresher|worked|years?)\b/.test(lower),
      tip: 'Say how many years you have worked, or write "Fresher".'
    },
    {
      label: 'Has a short summary',
      ok: /\b(summary|objective|profile)\b/.test(lower),
      tip: 'Add 2–3 lines at the top about who you are and the job you want.'
    },
    {
      label: 'Good length (80–700 words)',
      ok: wordCount >= 80 && wordCount <= 700,
      tip: wordCount < 80 ? 'Your resume is very short. Add more detail about your work.' : 'Your resume is long. Keep it to one or two pages.'
    }
  ];
  const structureScore = checks.filter(c => c.ok).length / checks.length;
  const score = Math.round((keywordScore * 0.7 + structureScore * 0.3) * 100);
  return { score, matched, missing, checks };
}
