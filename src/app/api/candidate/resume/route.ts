import { NextRequest, NextResponse } from 'next/server';
import { requireAuthenticatedUser } from '@/src/lib/adminAuth';
import { getSupabaseAdmin } from '@/src/lib/otpServer';
import { checkRateLimit } from '@/src/lib/rateLimit';
import { safeErrorResponse } from '@/src/lib/safeError';

const BUCKET_ID = 'candidate-resumes';
const MAX_RESUME_BYTES = 5 * 1024 * 1024; // 5 MB limit for crisp performance
const SIGNED_URL_TTL = 3600; // 1 hour preview/download signed link

const ALLOWED_RESUME_EXTENSIONS = new Set(['.pdf', '.doc', '.docx']);
const ALLOWED_RESUME_MIME_TYPES = new Set([
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
]);

function sanitizeResumeFileName(name: string): string {
  const cleaned = name.replace(/[^a-zA-Z0-9._-]/g, '_').replace(/\.+/g, '.');
  return cleaned.slice(0, 120) || 'resume.pdf';
}

function getExtension(name: string): string {
  const idx = name.lastIndexOf('.');
  return idx >= 0 ? name.slice(idx).toLowerCase() : '';
}

function isValidResumeSignature(buffer: Buffer, ext: string): boolean {
  if (buffer.length < 4) return false;
  if (ext === '.pdf') {
    return buffer.subarray(0, 4).toString('ascii') === '%PDF';
  }
  if (ext === '.docx') {
    // DOCX is a ZIP container starting with PK\x03\x04
    return buffer[0] === 0x50 && buffer[1] === 0x4b;
  }
  if (ext === '.doc') {
    // Legacy OLE Compound File or RTF
    const isOle = buffer[0] === 0xd0 && buffer[1] === 0xcf && buffer[2] === 0x11 && buffer[3] === 0xe0;
    const isRtf = buffer.subarray(0, 5).toString('ascii') === '{\\rtf';
    return isOle || isRtf;
  }
  return false;
}

/**
 * GET /api/candidate/resume
 * Returns current primary uploaded CV metadata + fresh signed preview & download URLs.
 */
export async function GET(req: NextRequest) {
  try {
    const { user, errorResponse } = await requireAuthenticatedUser(req);
    if (!user || errorResponse) return errorResponse!;

    const supabaseAdmin = getSupabaseAdmin();
    const { data: candidate } = await supabaseAdmin
      .from('candidates')
      .select('id, resume_url, resume_file_name, resume_uploaded_at')
      .eq('profile_id', user.id)
      .maybeSingle();

    if (!candidate) {
      return NextResponse.json({ success: false, error: 'Student profile not found.' }, { status: 404 });
    }

    const { data: primaryResume } = await supabaseAdmin
      .from('candidate_resumes')
      .select('id, file_name, file_url, storage_path, file_size_bytes, mime_type, created_at, updated_at')
      .eq('candidate_id', candidate.id)
      .eq('is_primary', true)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    const storagePath = primaryResume?.storage_path || primaryResume?.file_url || candidate.resume_url;
    if (!storagePath) {
      return NextResponse.json({
        success: true,
        hasResume: false,
        resume: null
      });
    }

    const fileName = primaryResume?.file_name || candidate.resume_file_name || 'Resume.pdf';

    const [{ data: previewSigned }, { data: downloadSigned }] = await Promise.all([
      supabaseAdmin.storage.from(BUCKET_ID).createSignedUrl(storagePath, SIGNED_URL_TTL),
      supabaseAdmin.storage.from(BUCKET_ID).createSignedUrl(storagePath, SIGNED_URL_TTL, { download: fileName })
    ]);

    return NextResponse.json({
      success: true,
      hasResume: true,
      resume: {
        id: primaryResume?.id || null,
        fileName,
        storagePath,
        fileSizeBytes: primaryResume?.file_size_bytes || null,
        mimeType: primaryResume?.mime_type || null,
        uploadedAt: primaryResume?.updated_at || primaryResume?.created_at || candidate.resume_uploaded_at || null,
        previewUrl: previewSigned?.signedUrl || null,
        downloadUrl: downloadSigned?.signedUrl || previewSigned?.signedUrl || null
      }
    });
  } catch (err: unknown) {
    return safeErrorResponse({
      context: 'candidate_resume_get',
      internalError: err,
      userMessage: 'Failed to retrieve resume.',
      status: 500
    });
  }
}

/**
 * POST /api/candidate/resume
 * Uploads or replaces student's Resume / CV (PDF, DOC, DOCX <= 5MB) in private candidate-resumes bucket.
 */
export async function POST(req: NextRequest) {
  try {
    const rateLimit = await checkRateLimit(req, {
      action: 'candidate_resume_upload',
      maxAttempts: 20,
      windowSeconds: 900
    });
    if (!rateLimit.allowed && rateLimit.response) return rateLimit.response;

    const { user, errorResponse } = await requireAuthenticatedUser(req);
    if (!user || errorResponse) return errorResponse!;

    const formData = await req.formData().catch(() => null);
    if (!formData) {
      return NextResponse.json({ success: false, error: 'Multipart form data with resume file is required.' }, { status: 400 });
    }

    const fileEntry = formData.get('resume') || formData.get('file');
    if (!(fileEntry instanceof File)) {
      return NextResponse.json({ success: false, error: 'Please select a PDF, DOC, or DOCX resume file.' }, { status: 400 });
    }

    if (fileEntry.size <= 0 || fileEntry.size > MAX_RESUME_BYTES) {
      return NextResponse.json(
        { success: false, error: 'Resume file size must be between 1 byte and 5 MB.' },
        { status: 400 }
      );
    }

    const safeName = sanitizeResumeFileName(fileEntry.name || 'resume.pdf');
    const ext = getExtension(safeName);

    if (!ALLOWED_RESUME_EXTENSIONS.has(ext)) {
      return NextResponse.json(
        { success: false, error: 'Unsupported resume format. Please upload a PDF, DOC, or DOCX file.' },
        { status: 400 }
      );
    }

    if (fileEntry.type && !ALLOWED_RESUME_MIME_TYPES.has(fileEntry.type) && fileEntry.type !== 'application/octet-stream') {
      return NextResponse.json(
        { success: false, error: 'Invalid resume MIME type. Allowed types: PDF, DOC, DOCX.' },
        { status: 400 }
      );
    }

    const arrayBuffer = await fileEntry.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    if (!isValidResumeSignature(buffer, ext)) {
      return NextResponse.json(
        { success: false, error: 'File contents do not match PDF/DOC/DOCX signature.' },
        { status: 400 }
      );
    }

    const supabaseAdmin = getSupabaseAdmin();
    const { data: candidate } = await supabaseAdmin
      .from('candidates')
      .select('id, resume_url')
      .eq('profile_id', user.id)
      .maybeSingle();

    if (!candidate) {
      return NextResponse.json({ success: false, error: 'Only registered students can upload resumes.' }, { status: 403 });
    }

    const storagePath = `${candidate.id}/${Date.now()}-${safeName}`;
    const mimeType =
      ext === '.pdf'
        ? 'application/pdf'
        : ext === '.doc'
          ? 'application/msword'
          : 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

    const { error: uploadErr } = await supabaseAdmin.storage
      .from(BUCKET_ID)
      .upload(storagePath, buffer, {
        contentType: mimeType,
        cacheControl: '3600',
        upsert: true
      });

    if (uploadErr) {
      return safeErrorResponse({
        context: 'candidate_resume_storage_upload',
        internalError: uploadErr,
        userMessage: 'Failed to save resume file to secure storage.',
        status: 500
      });
    }

    // Remove old storage object if replacing cleanly
    if (candidate.resume_url && candidate.resume_url !== storagePath) {
      await supabaseAdmin.storage.from(BUCKET_ID).remove([candidate.resume_url]).catch(() => {});
    }

    const nowIso = new Date().toISOString();

    await supabaseAdmin
      .from('candidate_resumes')
      .update({ is_primary: false, updated_at: nowIso })
      .eq('candidate_id', candidate.id);

    const { data: insertedResume, error: dbErr } = await supabaseAdmin
      .from('candidate_resumes')
      .insert({
        candidate_id: candidate.id,
        file_name: safeName,
        file_url: storagePath,
        storage_path: storagePath,
        file_size_bytes: buffer.length,
        mime_type: mimeType,
        is_primary: true,
        updated_at: nowIso
      })
      .select('*')
      .single();

    if (dbErr) {
      return safeErrorResponse({
        context: 'candidate_resume_db_insert',
        internalError: dbErr,
        userMessage: 'Uploaded file, but failed to save resume record.',
        status: 500
      });
    }

    await supabaseAdmin
      .from('candidates')
      .update({
        resume_url: storagePath,
        resume_file_name: safeName,
        resume_uploaded_at: nowIso,
        updated_at: nowIso
      })
      .eq('id', candidate.id);

    const [{ data: previewSigned }, { data: downloadSigned }] = await Promise.all([
      supabaseAdmin.storage.from(BUCKET_ID).createSignedUrl(storagePath, SIGNED_URL_TTL),
      supabaseAdmin.storage.from(BUCKET_ID).createSignedUrl(storagePath, SIGNED_URL_TTL, { download: safeName })
    ]);

    return NextResponse.json({
      success: true,
      hasResume: true,
      resume: {
        id: insertedResume.id,
        fileName: safeName,
        storagePath,
        fileSizeBytes: buffer.length,
        mimeType,
        uploadedAt: nowIso,
        previewUrl: previewSigned?.signedUrl || null,
        downloadUrl: downloadSigned?.signedUrl || previewSigned?.signedUrl || null
      }
    });
  } catch (err: unknown) {
    return safeErrorResponse({
      context: 'candidate_resume_post',
      internalError: err,
      userMessage: 'Unexpected error while uploading resume.',
      status: 500
    });
  }
}

/**
 * DELETE /api/candidate/resume
 * Deletes the student's uploaded CV from storage and clears metadata in DB.
 */
export async function DELETE(req: NextRequest) {
  try {
    const { user, errorResponse } = await requireAuthenticatedUser(req);
    if (!user || errorResponse) return errorResponse!;

    const supabaseAdmin = getSupabaseAdmin();
    const { data: candidate } = await supabaseAdmin
      .from('candidates')
      .select('id, resume_url')
      .eq('profile_id', user.id)
      .maybeSingle();

    if (!candidate) {
      return NextResponse.json({ success: false, error: 'Student profile not found.' }, { status: 404 });
    }

    const { data: resumes } = await supabaseAdmin
      .from('candidate_resumes')
      .select('id, storage_path, file_url')
      .eq('candidate_id', candidate.id);

    const paths = new Set<string>();
    if (candidate.resume_url) paths.add(candidate.resume_url);
    for (const r of resumes || []) {
      if (r.storage_path) paths.add(r.storage_path);
      else if (r.file_url) paths.add(r.file_url);
    }

    if (paths.size > 0) {
      await supabaseAdmin.storage.from(BUCKET_ID).remove(Array.from(paths));
    }

    await supabaseAdmin.from('candidate_resumes').delete().eq('candidate_id', candidate.id);

    await supabaseAdmin
      .from('candidates')
      .update({
        resume_url: null,
        resume_file_name: null,
        resume_uploaded_at: null,
        updated_at: new Date().toISOString()
      })
      .eq('id', candidate.id);

    return NextResponse.json({ success: true, deleted: true });
  } catch (err: unknown) {
    return safeErrorResponse({
      context: 'candidate_resume_delete',
      internalError: err,
      userMessage: 'Failed to delete resume.',
      status: 500
    });
  }
}
