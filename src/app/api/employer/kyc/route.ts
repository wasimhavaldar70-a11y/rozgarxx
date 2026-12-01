import { NextRequest, NextResponse } from 'next/server';
import { requireAuthenticatedUser } from '@/src/lib/adminAuth';
import { getSupabaseAdmin } from '@/src/lib/otpServer';
import { checkRateLimit } from '@/src/lib/rateLimit';
import { safeErrorResponse } from '@/src/lib/safeError';
import {
  isValidGstin,
  isValidUdyamNumber,
  isCorporateEmailDomain,
  extractClientIp
} from '@/src/lib/legalCompliance';

const BUCKET_ID = 'employer-documents';
const ALLOWED_EXT = new Set(['.pdf', '.jpg', '.jpeg', '.png']);
const MAX_DOC_BYTES = 8 * 1024 * 1024;

function sanitizeDocName(name: string): string {
  return (name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120) || 'kyc_document.pdf');
}

/**
 * GET /api/employer/kyc
 * Returns the authenticated employer's KYC verification details, GSTIN, Udyam number, and uploaded proofs.
 */
export async function GET(req: NextRequest) {
  try {
    const { user, errorResponse } = await requireAuthenticatedUser(req);
    if (!user || errorResponse) return errorResponse!;

    const supabaseAdmin = getSupabaseAdmin();
    const { data: employer } = await supabaseAdmin
      .from('employers')
      .select('id')
      .eq('profile_id', user.id)
      .maybeSingle();

    if (!employer) {
      return NextResponse.json({ success: false, error: 'Employer profile not found.' }, { status: 404 });
    }

    const { data: company } = await supabaseAdmin
      .from('companies')
      .select('id, name, contact_email, contact_phone, gst_number, udyam_number, official_domain_verified, kyc_document_path, kyc_submitted_at, verification_status, verification_notes')
      .eq('employer_id', employer.id)
      .maybeSingle();

    if (!company) {
      return NextResponse.json({ success: false, error: 'Company record not found.' }, { status: 404 });
    }

    const { data: docs } = await supabaseAdmin
      .from('employer_documents')
      .select('id, document_type, document_url, verification_status, created_at')
      .eq('company_id', company.id)
      .order('created_at', { ascending: false })
      .limit(10);

    return NextResponse.json({
      success: true,
      company,
      documents: docs || []
    });
  } catch (err: unknown) {
    return safeErrorResponse({
      context: 'employer_kyc_get',
      internalError: err,
      userMessage: 'Failed to load company KYC status.',
      status: 500
    });
  }
}

/**
 * POST /api/employer/kyc
 * Submits GSTIN, Udyam certificate number, official email check, and/or proof document
 * to verify the employer organization before publishing vacancies.
 */
export async function POST(req: NextRequest) {
  try {
    const rateLimit = await checkRateLimit(req, {
      action: 'employer_kyc_submit',
      maxAttempts: 20,
      windowSeconds: 900
    });
    if (!rateLimit.allowed && rateLimit.response) return rateLimit.response;

    const { user, errorResponse } = await requireAuthenticatedUser(req);
    if (!user || errorResponse) return errorResponse!;

    const supabaseAdmin = getSupabaseAdmin();
    const { data: profile } = await supabaseAdmin
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .maybeSingle();

    if (profile?.role !== 'employer' && profile?.role !== 'super_admin') {
      return NextResponse.json({ success: false, error: 'Only employers can submit Company KYC.' }, { status: 403 });
    }

    const { data: employer } = await supabaseAdmin
      .from('employers')
      .select('id')
      .eq('profile_id', user.id)
      .maybeSingle();

    if (!employer) {
      return NextResponse.json({ success: false, error: 'Employer profile not found.' }, { status: 404 });
    }

    const { data: company } = await supabaseAdmin
      .from('companies')
      .select('*')
      .eq('employer_id', employer.id)
      .maybeSingle();

    if (!company) {
      return NextResponse.json({ success: false, error: 'Company profile not found.' }, { status: 404 });
    }

    const contentType = req.headers.get('content-type') || '';
    let gstNumber = '';
    let udyamNumber = '';
    let officialEmail = '';
    let documentType = 'GSTIN / Udyam Certificate';
    let docFile: File | null = null;

    if (contentType.includes('multipart/form-data')) {
      const fd = await req.formData();
      gstNumber = String(fd.get('gstNumber') || '').trim().toUpperCase();
      udyamNumber = String(fd.get('udyamNumber') || '').trim().toUpperCase();
      officialEmail = String(fd.get('officialEmail') || company.contact_email || user.email || '').trim().toLowerCase();
      documentType = String(fd.get('documentType') || 'GST / Udyam Certificate').trim().slice(0, 80);
      const entry = fd.get('document');
      if (entry instanceof File && entry.size > 0) docFile = entry;
    } else {
      const body = await req.json().catch(() => ({}));
      gstNumber = String(body?.gstNumber || '').trim().toUpperCase();
      udyamNumber = String(body?.udyamNumber || '').trim().toUpperCase();
      officialEmail = String(body?.officialEmail || company.contact_email || user.email || '').trim().toLowerCase();
      documentType = String(body?.documentType || 'GST / Udyam Certificate').trim().slice(0, 80);
    }

    if (gstNumber && !isValidGstin(gstNumber)) {
      return NextResponse.json(
        { success: false, error: 'Invalid 15-character Indian GSTIN format (e.g. 27AABCA1234B1Z5).' },
        { status: 400 }
      );
    }

    if (udyamNumber && !isValidUdyamNumber(udyamNumber)) {
      return NextResponse.json(
        { success: false, error: 'Invalid Udyam Registration format (e.g. UDYAM-MH-15-0012345).' },
        { status: 400 }
      );
    }

    const hasCorporateDomain = isCorporateEmailDomain(officialEmail);
    if (!gstNumber && !udyamNumber && !docFile && !hasCorporateDomain) {
      return NextResponse.json(
        {
          success: false,
          error:
            'Please provide a valid GSTIN, Udyam Registration number, corporate email domain, or upload a business proof certificate.'
        },
        { status: 400 }
      );
    }

    let uploadedPath: string | null = company.kyc_document_path || null;
    if (docFile) {
      if (docFile.size > MAX_DOC_BYTES) {
        return NextResponse.json({ success: false, error: 'KYC document cannot exceed 8 MB.' }, { status: 400 });
      }
      const safeName = sanitizeDocName(docFile.name);
      const ext = safeName.slice(safeName.lastIndexOf('.')).toLowerCase();
      if (!ALLOWED_EXT.has(ext)) {
        return NextResponse.json(
          { success: false, error: 'KYC certificate must be PDF, JPG, or PNG format.' },
          { status: 400 }
        );
      }

      const buf = Buffer.from(await docFile.arrayBuffer());
      const storagePath = `${user.id}/${Date.now()}-${safeName}`;
      const mime = ext === '.pdf' ? 'application/pdf' : ext === '.png' ? 'image/png' : 'image/jpeg';

      const { error: uploadErr } = await supabaseAdmin.storage
        .from(BUCKET_ID)
        .upload(storagePath, buf, { contentType: mime, upsert: true });

      if (uploadErr) {
        return safeErrorResponse({
          context: 'employer_kyc_upload',
          internalError: uploadErr,
          userMessage: 'Failed to store KYC document securely.',
          status: 500
        });
      }

      uploadedPath = storagePath;
      await supabaseAdmin.from('employer_documents').insert({
        company_id: company.id,
        document_type: documentType,
        document_url: storagePath,
        verification_status: 'Pending'
      });
    }

    const nowIso = new Date().toISOString();
    const { data: updatedCompany, error: updateErr } = await supabaseAdmin
      .from('companies')
      .update({
        gst_number: gstNumber || company.gst_number,
        udyam_number: udyamNumber || company.udyam_number,
        contact_email: officialEmail || company.contact_email,
        official_domain_verified: hasCorporateDomain || Boolean(company.official_domain_verified),
        kyc_document_path: uploadedPath,
        kyc_submitted_at: nowIso,
        verification_status: company.verification_status === 'Verified' ? 'Verified' : 'Pending',
        updated_at: nowIso
      })
      .eq('id', company.id)
      .select('*')
      .single();

    if (updateErr) {
      return safeErrorResponse({
        context: 'employer_kyc_company_update',
        internalError: updateErr,
        userMessage: 'Failed to update company KYC details.',
        status: 500
      });
    }

    await supabaseAdmin.from('audit_logs').insert({
      admin_id: user.id,
      admin_name: updatedCompany.name,
      action: 'EMPLOYER_KYC_SUBMITTED',
      target_type: 'employer',
      target_id: company.id,
      details: `Employer KYC submitted (GSTIN: ${gstNumber || 'N/A'}, Udyam: ${udyamNumber || 'N/A'}, CorpEmail: ${hasCorporateDomain}, IP: ${extractClientIp(req.headers)})`
    });

    return NextResponse.json({
      success: true,
      message:
        updatedCompany.verification_status === 'Verified'
          ? 'Company KYC details updated cleanly.'
          : 'KYC documents submitted! RozgarX compliance team reviews GSTIN/Udyam before live job posting.',
      company: updatedCompany
    });
  } catch (err: unknown) {
    return safeErrorResponse({
      context: 'employer_kyc_post',
      internalError: err,
      userMessage: 'Unable to submit Company KYC.',
      status: 500
    });
  }
}
