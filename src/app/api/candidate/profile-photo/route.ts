import { NextRequest, NextResponse } from 'next/server';
import { requireAuthenticatedUser } from '@/src/lib/adminAuth';
import { getSupabaseAdmin } from '@/src/lib/otpServer';
import { checkRateLimit } from '@/src/lib/rateLimit';
import { safeErrorResponse } from '@/src/lib/safeError';

const MAX_WEBP_BYTES = 51200; // Strict 50 KB maximum
const BUCKET_ID = 'student-profiles';
const SIGNED_URL_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

function isValidWebpMagic(buffer: Buffer): boolean {
  if (buffer.length < 12) return false;
  const riff = buffer.subarray(0, 4).toString('ascii');
  const webp = buffer.subarray(8, 12).toString('ascii');
  return riff === 'RIFF' && webp === 'WEBP';
}

/**
 * GET /api/candidate/profile-photo
 * Generates a fresh signed URL for the authenticated student's private WebP profile picture.
 */
export async function GET(req: NextRequest) {
  try {
    const { user, errorResponse } = await requireAuthenticatedUser(req);
    if (!user || errorResponse) return errorResponse!;

    const supabaseAdmin = getSupabaseAdmin();
    const { data: candidate } = await supabaseAdmin
      .from('candidates')
      .select('id, profile_photo_path, profile_photo_url, profile_photo_updated_at')
      .eq('profile_id', user.id)
      .maybeSingle();

    if (!candidate) {
      return NextResponse.json({ success: false, error: 'Student profile not found.' }, { status: 404 });
    }

    const storagePath = candidate.profile_photo_path || `${candidate.id}/profile.webp`;
    const { data: signedData } = await supabaseAdmin.storage
      .from(BUCKET_ID)
      .createSignedUrl(storagePath, SIGNED_URL_TTL_SECONDS);

    return NextResponse.json({
      success: true,
      path: candidate.profile_photo_path || null,
      url: signedData?.signedUrl || candidate.profile_photo_url || null,
      updatedAt: candidate.profile_photo_updated_at || null
    });
  } catch (err: unknown) {
    return safeErrorResponse({
      context: 'candidate_profile_photo_get',
      internalError: err,
      userMessage: 'Failed to load profile photo.',
      status: 500
    });
  }
}

/**
 * POST /api/candidate/profile-photo
 * Validates WebP binary & strict < 50 KB size limit, uploads to student-profiles/{student_id}/profile.webp,
 * and saves the path/URL in candidates + profiles.
 */
export async function POST(req: NextRequest) {
  try {
    const rateLimit = await checkRateLimit(req, {
      action: 'candidate_profile_photo_upload',
      maxAttempts: 20,
      windowSeconds: 900
    });
    if (!rateLimit.allowed && rateLimit.response) return rateLimit.response;

    const { user, errorResponse } = await requireAuthenticatedUser(req);
    if (!user || errorResponse) return errorResponse!;

    const formData = await req.formData().catch(() => null);
    if (!formData) {
      return NextResponse.json({ success: false, error: 'Multipart form data with photo is required.' }, { status: 400 });
    }

    const fileEntry = formData.get('photo') || formData.get('file');
    if (!(fileEntry instanceof File)) {
      return NextResponse.json({ success: false, error: 'Please select an image file to upload.' }, { status: 400 });
    }

    if (fileEntry.size <= 0) {
      return NextResponse.json({ success: false, error: 'Uploaded image file is empty.' }, { status: 400 });
    }

    if (fileEntry.size >= MAX_WEBP_BYTES) {
      return NextResponse.json(
        {
          success: false,
          error: `Profile photo must be strictly under 50 KB in WebP format (received ${(fileEntry.size / 1024).toFixed(1)} KB).`
        },
        { status: 400 }
      );
    }

    if (fileEntry.type && fileEntry.type !== 'image/webp') {
      return NextResponse.json(
        { success: false, error: 'Only WebP (image/webp) format is accepted for student profile photos.' },
        { status: 400 }
      );
    }

    const arrayBuffer = await fileEntry.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    if (buffer.length >= MAX_WEBP_BYTES) {
      return NextResponse.json(
        { success: false, error: 'Profile photo size must be strictly less than 50 KB.' },
        { status: 400 }
      );
    }

    if (!isValidWebpMagic(buffer)) {
      return NextResponse.json(
        { success: false, error: 'Invalid image header. Please upload a valid WebP image.' },
        { status: 400 }
      );
    }

    const supabaseAdmin = getSupabaseAdmin();
    const { data: candidate, error: candErr } = await supabaseAdmin
      .from('candidates')
      .select('id, profile_id')
      .eq('profile_id', user.id)
      .maybeSingle();

    if (candErr || !candidate) {
      return NextResponse.json(
        { success: false, error: 'Only registered students can upload a student profile picture.' },
        { status: 403 }
      );
    }

    const storagePath = `${candidate.id}/profile.webp`;
    const { error: uploadErr } = await supabaseAdmin.storage
      .from(BUCKET_ID)
      .upload(storagePath, buffer, {
        contentType: 'image/webp',
        cacheControl: '3600',
        upsert: true
      });

    if (uploadErr) {
      return safeErrorResponse({
        context: 'candidate_profile_photo_storage_upload',
        internalError: uploadErr,
        userMessage: 'Failed to store profile photo in Supabase Storage.',
        status: 500
      });
    }

    const { data: signedData } = await supabaseAdmin.storage
      .from(BUCKET_ID)
      .createSignedUrl(storagePath, SIGNED_URL_TTL_SECONDS);

    const photoUrl = signedData?.signedUrl || `${BUCKET_ID}/${storagePath}`;
    const nowIso = new Date().toISOString();

    await supabaseAdmin
      .from('candidates')
      .update({
        profile_photo_path: storagePath,
        profile_photo_url: photoUrl,
        profile_photo_updated_at: nowIso,
        updated_at: nowIso
      })
      .eq('id', candidate.id);

    await supabaseAdmin
      .from('profiles')
      .update({
        avatar_url: photoUrl,
        updated_at: nowIso
      })
      .eq('id', user.id);

    return NextResponse.json({
      success: true,
      bucket: BUCKET_ID,
      path: `${BUCKET_ID}/${storagePath}`,
      storagePath,
      url: photoUrl,
      sizeBytes: buffer.length,
      format: 'image/webp',
      updatedAt: nowIso
    });
  } catch (err: unknown) {
    return safeErrorResponse({
      context: 'candidate_profile_photo_post',
      internalError: err,
      userMessage: 'Unexpected error while uploading profile picture.',
      status: 500
    });
  }
}

/**
 * DELETE /api/candidate/profile-photo
 * Removes the student's WebP avatar from student-profiles bucket and clears DB columns.
 */
export async function DELETE(req: NextRequest) {
  try {
    const { user, errorResponse } = await requireAuthenticatedUser(req);
    if (!user || errorResponse) return errorResponse!;

    const supabaseAdmin = getSupabaseAdmin();
    const { data: candidate } = await supabaseAdmin
      .from('candidates')
      .select('id, profile_photo_path')
      .eq('profile_id', user.id)
      .maybeSingle();

    if (!candidate) {
      return NextResponse.json({ success: false, error: 'Student profile not found.' }, { status: 404 });
    }

    const pathToRemove = candidate.profile_photo_path || `${candidate.id}/profile.webp`;
    await supabaseAdmin.storage.from(BUCKET_ID).remove([pathToRemove]);

    const nowIso = new Date().toISOString();
    await supabaseAdmin
      .from('candidates')
      .update({
        profile_photo_path: null,
        profile_photo_url: null,
        profile_photo_updated_at: null,
        updated_at: nowIso
      })
      .eq('id', candidate.id);

    await supabaseAdmin
      .from('profiles')
      .update({ avatar_url: null, updated_at: nowIso })
      .eq('id', user.id);

    return NextResponse.json({ success: true, removed: true });
  } catch (err: unknown) {
    return safeErrorResponse({
      context: 'candidate_profile_photo_delete',
      internalError: err,
      userMessage: 'Failed to remove profile picture.',
      status: 500
    });
  }
}
