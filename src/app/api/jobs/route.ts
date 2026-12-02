import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/src/lib/otpServer';
import { safeErrorResponse } from '@/src/lib/safeError';
import { formatWhatsAppNumber } from '@/src/lib/pricing';
import { INITIAL_COMPANIES, INITIAL_JOBS } from '@/src/data/seed';
import { Job } from '@/src/types';

function mapDbJobToAppJob(row: any, unlocked: boolean): Job {
  const rawCompanyName = row.companies?.name || row.company_name || 'Verified Maharashtra Employer';
  // Employers can hide phone / WhatsApp per job; candidates then use in-app Chat with HR
  const contactAllowed = row.show_contact_number !== false;
  const rawPhone = contactAllowed ? row.contact_phone || row.companies?.contact_phone || '' : '';
  const rawEmail = row.contact_email || row.companies?.contact_email || '';
  const wa = unlocked ? formatWhatsAppNumber(rawPhone) : { waDigits: '', displayPhone: '', isValid: false };

  return {
    id: String(row.id),
    employerId: unlocked ? String(row.employer_id || '') : '',
    companyId: unlocked ? String(row.company_id || '') : `locked_${row.id}`,
    companyName: unlocked ? rawCompanyName : 'Verified Maharashtra Employer (sign up free to view)',
    companyLogo: unlocked ? row.companies?.logo_url || undefined : undefined,
    title: String(row.title || ''),
    category: String(row.category || 'General'),
    description: String(row.description || ''),
    responsibilities: Array.isArray(row.responsibilities) ? row.responsibilities : [],
    requiredSkills: Array.isArray(row.required_skills) ? row.required_skills : [],
    educationRequirement: String(row.education_requirement || 'Any Graduate'),
    experienceMinYears: Number(row.experience_min_years ?? 0),
    experienceMaxYears: Number(row.experience_max_years ?? 3),
    salaryMin: Number(row.salary_min ?? 0),
    salaryMax: Number(row.salary_max ?? 0),
    salaryType: (row.salary_type as Job['salaryType']) || 'Per Month',
    vacancies: Number(row.vacancies ?? 1),
    jobType: (row.job_type as Job['jobType']) || 'Full Time',
    workMode: (row.work_mode as Job['workMode']) || 'Office',
    district: unlocked ? String(row.district || 'Maharashtra') : 'Maharashtra (Locked)',
    city: unlocked ? String(row.city || '') : '',
    address: unlocked ? String(row.address || row.companies?.address || '') : '',
    contactEmail: unlocked ? rawEmail || undefined : undefined,
    contactPhone: unlocked ? rawPhone || undefined : undefined,
    whatsappNumber: unlocked && wa.isValid ? wa.waDigits : undefined,
    status: (row.status as Job['status']) || 'approved',
    companyVerified: unlocked ? row.companies?.verification_status === 'Verified' : false,
    applicationDeadline: String(row.application_deadline || '2026-12-31'),
    validityDays: Number(row.validity_days ?? 30),
    expiresAt: row.expires_at ? String(row.expires_at) : undefined,
    isFeatured: Boolean(row.is_featured),
    featuredUntil: row.featured_until || undefined,
    viewCount: Number(row.view_count ?? 0),
    applicationCount: Number(row.application_count ?? 0),
    createdAt: String(row.created_at || new Date().toISOString()),
    updatedAt: String(row.updated_at || row.created_at || new Date().toISOString()),
    isRestrictedLocked: !unlocked,
    showContactNumber: contactAllowed
  };
}

function redactSeedJob(job: Job, unlocked: boolean): Job {
  const matchingCompany = INITIAL_COMPANIES.find((c) => c.id === job.companyId);
  const rawPhone = job.contactPhone || matchingCompany?.contactPhone || '';
  const wa = unlocked ? formatWhatsAppNumber(rawPhone) : { waDigits: '', displayPhone: '', isValid: false };

  if (unlocked) {
    return {
      ...job,
      contactPhone: rawPhone || job.contactPhone,
      whatsappNumber: wa.isValid ? wa.waDigits : undefined,
      isRestrictedLocked: false
    };
  }

  return {
    ...job,
    employerId: '',
    companyId: `locked_${job.id}`,
    companyName: 'Verified Maharashtra Employer (sign up free to view)',
    companyLogo: undefined,
    companyVerified: false,
    district: 'Maharashtra (Locked)',
    city: '',
    address: '',
    contactEmail: undefined,
    contactPhone: undefined,
    whatsappNumber: undefined,
    isRestrictedLocked: true
  };
}

function isExpired(expiresAt?: string | null): boolean {
  return Boolean(expiresAt && new Date(expiresAt).getTime() <= Date.now());
}

/**
 * GET /api/jobs
 * Server-enforced access endpoint.
 * Anonymous visitors receive ONLY job title, description, salary range, required skills,
 * requirements, and job type — never company name, address, location, HR phone, or WhatsApp.
 * Any logged-in, non-suspended user (free account) receives full details. No payment required.
 */
export async function GET(req: NextRequest) {
  try {
    const authHeader = req.headers.get('authorization') || '';
    const token = authHeader.toLowerCase().startsWith('bearer ')
      ? authHeader.slice(7).trim()
      : '';

    const supabaseAdmin = getSupabaseAdmin();

    let callerUserId: string | null = null;
    let isPaidStudent = false;
    let hasFreeAccountAccess = false;
    let isSuperAdmin = false;
    let currentEmployerId: string | null = null;

    if (token) {
      const { data: userData } = await supabaseAdmin.auth.getUser(token);
      if (userData?.user) {
        callerUserId = userData.user.id;

        const [{ data: prof }, { data: cand }, { data: emp }] = await Promise.all([
          supabaseAdmin.from('profiles').select('role').eq('id', callerUserId).maybeSingle(),
          supabaseAdmin
            .from('candidates')
            .select('id, registration_fee_paid, registration_expires_at, is_suspended')
            .eq('profile_id', callerUserId)
            .maybeSingle(),
          supabaseAdmin.from('employers').select('id').eq('profile_id', callerUserId).maybeSingle()
        ]);

        isSuperAdmin = prof?.role === 'super_admin';
        isPaidStudent = Boolean(cand?.registration_fee_paid) && !Boolean(cand?.is_suspended) && !isExpired(cand?.registration_expires_at);
        // Free access model: any logged-in, non-suspended user sees full company & contact details
        hasFreeAccountAccess = !Boolean(cand?.is_suspended);
        currentEmployerId = emp?.id || null;
      }
    }

    // Auto-expire jobs older than 15-30 days before serving live vacancies
    await supabaseAdmin.rpc('auto_expire_old_jobs');
    const nowIso = new Date().toISOString();
    const todayDate = nowIso.slice(0, 10);

    const { data: dbJobs, error: jobsErr } = await supabaseAdmin
      .from('jobs')
      .select(`
        *,
        companies ( id, name, logo_url, verification_status, district, city, address, contact_email, contact_phone )
      `)
      .eq('status', 'approved')
      .gt('expires_at', nowIso)
      .gte('application_deadline', todayDate)
      .order('is_featured', { ascending: false })
      .order('created_at', { ascending: false });

    if (jobsErr) {
      return safeErrorResponse({
        context: 'public_jobs_fetch',
        internalError: jobsErr,
        userMessage: 'Failed to load job listings.',
        status: 500
      });
    }

    const districtCounts: Record<string, number> = {};
    const rawDbRows = dbJobs || [];

    for (const row of rawDbRows) {
      const d = String(row.district || '');
      if (d) districtCounts[d] = (districtCounts[d] || 0) + 1;
    }

    // Build masked or unlocked DB jobs
    const mappedDbJobs: Job[] = rawDbRows.map((row) => {
      const unlocked =
        hasFreeAccountAccess ||
        isSuperAdmin ||
        Boolean(currentEmployerId && row.employer_id === currentEmployerId);
      return mapDbJobToAppJob(row, unlocked);
    });

    // Include approved seed jobs if not duplicated in live DB so Maharashtra discovery stays rich
    // while strictly redacting company/location/contact info when locked.
    const dbTitles = new Set(rawDbRows.map((r) => `${String(r.title).toLowerCase()}::${String(r.category).toLowerCase()}`));
    const extraSeedJobs: Job[] = [];
    for (const seedJob of INITIAL_JOBS) {
      if (seedJob.status !== 'approved') continue;
      if (seedJob.applicationDeadline && seedJob.applicationDeadline < todayDate) continue;
      if (dbTitles.has(`${seedJob.title.toLowerCase()}::${seedJob.category.toLowerCase()}`)) continue;
      if (seedJob.district) {
        districtCounts[seedJob.district] = (districtCounts[seedJob.district] || 0) + 1;
      }
      const unlocked = hasFreeAccountAccess || isSuperAdmin;
      extraSeedJobs.push(redactSeedJob(seedJob, unlocked));
    }

    const allJobs = [...mappedDbJobs, ...extraSeedJobs];
    const searchParams = req.nextUrl.searchParams;
    const q = (searchParams.get('q') || '').trim().toLowerCase();
    const categoryFilter = (searchParams.get('category') || '').trim().toLowerCase();
    const jobTypeFilter = (searchParams.get('jobType') || '').trim().toLowerCase();
    const districtFilter = (searchParams.get('district') || '').trim().toLowerCase();

    const filteredJobs = allJobs.filter((j) => {
      if (q) {
        const hay = [
          j.title,
          j.description,
          j.category,
          ...(j.requiredSkills || []),
          ...(j.isRestrictedLocked ? [] : [j.companyName, j.district, j.city])
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (categoryFilter && j.category.toLowerCase() !== categoryFilter) return false;
      if (jobTypeFilter && j.jobType.toLowerCase() !== jobTypeFilter) return false;
      // Only apply district filter against true district when user has unlocked company locations
      if (districtFilter && !j.isRestrictedLocked && j.district.toLowerCase() !== districtFilter) {
        return false;
      }
      return true;
    });

    return NextResponse.json({
      success: true,
      accessUnlocked: hasFreeAccountAccess || isSuperAdmin,
      isPaidStudent,
      isSuperAdmin,
      jobs: filteredJobs,
      districtCounts
    });
  } catch (err: unknown) {
    return safeErrorResponse({
      context: 'api_jobs_get',
      internalError: err,
      userMessage: 'Failed to retrieve jobs.',
      status: 500
    });
  }
}
