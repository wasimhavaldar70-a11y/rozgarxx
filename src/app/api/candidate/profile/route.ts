import { NextRequest, NextResponse } from 'next/server';
import { requireAuthenticatedUser } from '@/src/lib/adminAuth';
import { getSupabaseAdmin } from '@/src/lib/otpServer';
import { checkRateLimit } from '@/src/lib/rateLimit';
import { safeErrorResponse } from '@/src/lib/safeError';
import { CandidateProfileUpdateSchema, validatePayload } from '@/src/lib/validation';
import { calculateProfileCompletion } from '@/src/lib/profileCompletion';
import { CandidateProfile } from '@/src/types';

async function loadHydratedStudentProfile(userId: string) {
  const supabaseAdmin = getSupabaseAdmin();

  const { data: cand } = await supabaseAdmin
    .from('candidates')
    .select('*')
    .eq('profile_id', userId)
    .maybeSingle();

  if (!cand) return null;

  const [{ data: edu }, { data: exp }, { data: skillRows }, { data: resumeRow }] = await Promise.all([
    supabaseAdmin
      .from('candidate_education')
      .select('*')
      .eq('candidate_id', cand.id)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabaseAdmin
      .from('candidate_experience')
      .select('*')
      .eq('candidate_id', cand.id)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabaseAdmin
      .from('candidate_skills')
      .select('skill_name')
      .eq('candidate_id', cand.id),
    supabaseAdmin
      .from('candidate_resumes')
      .select('id, file_name, file_url, storage_path, summary, file_size_bytes, mime_type, created_at, updated_at')
      .eq('candidate_id', cand.id)
      .eq('is_primary', true)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle()
  ]);

  let signedPhotoUrl: string | undefined = cand.profile_photo_url || undefined;
  if (cand.profile_photo_path) {
    const { data: photoSigned } = await supabaseAdmin.storage
      .from('student-profiles')
      .createSignedUrl(cand.profile_photo_path, 60 * 60 * 24 * 7);
    if (photoSigned?.signedUrl) {
      signedPhotoUrl = photoSigned.signedUrl;
    }
  }

  let resumePreviewUrl: string | undefined;
  let resumeDownloadUrl: string | undefined;
  const storageResumePath = resumeRow?.storage_path || resumeRow?.file_url || cand.resume_url;
  const resumeFileName = resumeRow?.file_name || cand.resume_file_name || undefined;

  if (storageResumePath) {
    const [{ data: prev }, { data: dl }] = await Promise.all([
      supabaseAdmin.storage.from('candidate-resumes').createSignedUrl(storageResumePath, 3600),
      supabaseAdmin.storage
        .from('candidate-resumes')
        .createSignedUrl(storageResumePath, 3600, { download: resumeFileName || 'Resume.pdf' })
    ]);
    resumePreviewUrl = prev?.signedUrl || undefined;
    resumeDownloadUrl = dl?.signedUrl || prev?.signedUrl || undefined;
  }

  const profile: CandidateProfile = {
    id: cand.id,
    userId: cand.profile_id || userId,
    fullName: cand.full_name,
    email: cand.email,
    mobile: cand.mobile,
    address: cand.address || '',
    district: cand.district || 'Pune',
    city: cand.city || '',
    pincode: cand.pincode || '',
    profilePhoto: signedPhotoUrl,
    profilePhotoPath: cand.profile_photo_path || undefined,
    profilePhotoUpdatedAt: cand.profile_photo_updated_at || undefined,
    resumeUrl: storageResumePath || undefined,
    resumeFileName,
    resumeUploadedAt: resumeRow?.updated_at || resumeRow?.created_at || cand.resume_uploaded_at || undefined,
    resumeSummary: resumeRow?.summary || undefined,
    education: {
      id: edu?.id || `edu_${cand.id}`,
      highestQualification: edu?.highest_qualification || 'Graduate',
      degreeName: edu?.degree_name || '',
      institute: edu?.institute || '',
      passingYear: edu?.passing_year || '',
      percentageOrCgpa: edu?.percentage_cgpa || undefined
    },
    experience: {
      id: exp?.id || `exp_${cand.id}`,
      isFresher: exp ? Boolean(exp.is_fresher) : true,
      currentCompany: exp?.current_company || undefined,
      designation: exp?.designation || undefined,
      totalExperienceYears: Number(exp?.total_experience_years ?? 0),
      currentSalary: exp?.current_salary ? Number(exp.current_salary) : undefined,
      expectedSalary: exp?.expected_salary ? Number(exp.expected_salary) : 0
    },
    skills: Array.isArray(skillRows) ? skillRows.map((s) => s.skill_name) : [],
    languagesKnown: Array.isArray(cand.languages_known) ? cand.languages_known : ['Marathi', 'English'],
    preferredJobRoles: Array.isArray(cand.preferred_roles) ? cand.preferred_roles : [],
    preferredDistricts: Array.isArray(cand.preferred_districts) ? cand.preferred_districts : [cand.district || 'Pune'],
    isDiscoverable: Boolean(cand.is_discoverable ?? true),
    phoneVerified: true,
    registrationFeePaid: Boolean(cand.registration_fee_paid),
    registrationPaidAt: cand.registration_paid_at || undefined,
    createdAt: cand.created_at,
    updatedAt: cand.updated_at
  };

  const completion = calculateProfileCompletion(profile);
  profile.profileCompletionPct = completion.percentage;

  if (Number(cand.profile_completion_pct) !== completion.percentage) {
    await supabaseAdmin
      .from('candidates')
      .update({ profile_completion_pct: completion.percentage })
      .eq('id', cand.id);
  }

  return {
    profile,
    completion,
    resumeMeta: storageResumePath
      ? {
          id: resumeRow?.id || null,
          fileName: resumeFileName || 'Resume.pdf',
          storagePath: storageResumePath,
          fileSizeBytes: resumeRow?.file_size_bytes || null,
          mimeType: resumeRow?.mime_type || null,
          uploadedAt: resumeRow?.updated_at || resumeRow?.created_at || cand.resume_uploaded_at || null,
          previewUrl: resumePreviewUrl || null,
          downloadUrl: resumeDownloadUrl || null
        }
      : null
  };
}

/**
 * GET /api/candidate/profile
 * Loads full hydrated student profile, signed photo/resume URLs, and dynamic profile completion %.
 */
export async function GET(req: NextRequest) {
  try {
    const { user, errorResponse } = await requireAuthenticatedUser(req);
    if (!user || errorResponse) return errorResponse!;

    const hydrated = await loadHydratedStudentProfile(user.id);
    if (!hydrated) {
      return NextResponse.json({ success: false, error: 'Student profile not found.' }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      ...hydrated
    });
  } catch (err: unknown) {
    return safeErrorResponse({
      context: 'candidate_profile_get',
      internalError: err,
      userMessage: 'Failed to load student profile.',
      status: 500
    });
  }
}

/**
 * PATCH /api/candidate/profile
 * Persists student details, education, experience, and skills, and returns updated completion %.
 */
export async function PATCH(req: NextRequest) {
  try {
    const rateLimit = await checkRateLimit(req, {
      action: 'candidate_profile_update',
      maxAttempts: 40,
      windowSeconds: 900
    });
    if (!rateLimit.allowed && rateLimit.response) return rateLimit.response;

    const { user, errorResponse } = await requireAuthenticatedUser(req);
    if (!user || errorResponse) return errorResponse!;

    let rawBody: unknown;
    try {
      rawBody = await req.json();
    } catch {
      return NextResponse.json({ success: false, error: 'Invalid JSON request body.' }, { status: 400 });
    }

    const validation = validatePayload(CandidateProfileUpdateSchema, rawBody);
    if (!validation.success) return validation.response;
    const data = validation.data;

    const supabaseAdmin = getSupabaseAdmin();
    const { data: cand } = await supabaseAdmin
      .from('candidates')
      .select('id, profile_id')
      .eq('profile_id', user.id)
      .maybeSingle();

    if (!cand) {
      return NextResponse.json({ success: false, error: 'Student profile not found.' }, { status: 404 });
    }

    const nowIso = new Date().toISOString();
    const candPatch: Record<string, unknown> = { updated_at: nowIso };
    if (data.fullName !== undefined) candPatch.full_name = data.fullName;
    if (data.mobile !== undefined) candPatch.mobile = data.mobile;
    if (data.district !== undefined) candPatch.district = data.district;
    if (data.city !== undefined) candPatch.city = data.city;
    if (data.address !== undefined) candPatch.address = data.address;
    if (data.pincode !== undefined) candPatch.pincode = data.pincode;
    if (data.isDiscoverable !== undefined) candPatch.is_discoverable = data.isDiscoverable;
    if (data.languagesKnown !== undefined) candPatch.languages_known = data.languagesKnown;
    if (data.preferredJobRoles !== undefined) candPatch.preferred_roles = data.preferredJobRoles;
    if (data.preferredDistricts !== undefined) candPatch.preferred_districts = data.preferredDistricts;

    const { error: candUpErr } = await supabaseAdmin
      .from('candidates')
      .update(candPatch)
      .eq('id', cand.id);

    if (candUpErr) {
      return safeErrorResponse({
        context: 'candidate_profile_patch',
        internalError: candUpErr,
        userMessage: 'Failed to update profile.',
        status: 500
      });
    }

    if (data.fullName !== undefined || data.mobile !== undefined) {
      const profPatch: Record<string, unknown> = { updated_at: nowIso };
      if (data.fullName !== undefined) profPatch.full_name = data.fullName;
      if (data.mobile !== undefined) profPatch.mobile = data.mobile;
      await supabaseAdmin.from('profiles').update(profPatch).eq('id', user.id);
    }

    if (data.education) {
      const { data: existingEdu } = await supabaseAdmin
        .from('candidate_education')
        .select('id')
        .eq('candidate_id', cand.id)
        .limit(1)
        .maybeSingle();

      const eduPayload = {
        candidate_id: cand.id,
        highest_qualification: data.education.highestQualification,
        degree_name: data.education.degreeName || '',
        institute: data.education.institute || '',
        passing_year: data.education.passingYear || '',
        percentage_cgpa: data.education.percentageOrCgpa || null
      };

      if (existingEdu?.id) {
        await supabaseAdmin.from('candidate_education').update(eduPayload).eq('id', existingEdu.id);
      } else {
        await supabaseAdmin.from('candidate_education').insert(eduPayload);
      }
    }

    if (data.experience) {
      const { data: existingExp } = await supabaseAdmin
        .from('candidate_experience')
        .select('id')
        .eq('candidate_id', cand.id)
        .limit(1)
        .maybeSingle();

      const expPayload = {
        candidate_id: cand.id,
        is_fresher: data.experience.isFresher,
        total_experience_years: data.experience.totalExperienceYears,
        current_company: data.experience.currentCompany || null,
        designation: data.experience.designation || null,
        current_salary: data.experience.currentSalary ?? null,
        expected_salary: data.experience.expectedSalary ?? 0
      };

      if (existingExp?.id) {
        await supabaseAdmin.from('candidate_experience').update(expPayload).eq('id', existingExp.id);
      } else {
        await supabaseAdmin.from('candidate_experience').insert(expPayload);
      }
    }

    if (data.skills) {
      await supabaseAdmin.from('candidate_skills').delete().eq('candidate_id', cand.id);
      const uniqueSkills = Array.from(new Set(data.skills.map((s) => s.trim()).filter(Boolean)));
      if (uniqueSkills.length > 0) {
        await supabaseAdmin
          .from('candidate_skills')
          .insert(uniqueSkills.map((skill) => ({ candidate_id: cand.id, skill_name: skill })));
      }
    }

    const hydrated = await loadHydratedStudentProfile(user.id);
    return NextResponse.json({
      success: true,
      ...hydrated
    });
  } catch (err: unknown) {
    return safeErrorResponse({
      context: 'candidate_profile_patch_unhandled',
      internalError: err,
      userMessage: 'Failed to save student profile.',
      status: 500
    });
  }
}
