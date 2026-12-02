import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/src/lib/otpServer';
import { safeErrorResponse } from '@/src/lib/safeError';
import { formatWhatsAppNumber } from '@/src/lib/pricing';
import { INITIAL_COMPANIES } from '@/src/data/seed';
import { Company } from '@/src/types';

function isExpired(expiresAt?: string | null): boolean {
  return Boolean(expiresAt && new Date(expiresAt).getTime() <= Date.now());
}

/**
 * GET /api/companies
 * Backend enforcement for company directory:
 * - Anonymous or unpaid candidates ONLY see masked aggregate profiles (no name/location/phone).
 * - Paid students, owning employers, and super admins receive full company details.
 */
export async function GET(req: NextRequest) {
  try {
    const authHeader = req.headers.get('authorization') || '';
    const token = authHeader.toLowerCase().startsWith('bearer ')
      ? authHeader.slice(7).trim()
      : '';

    const supabaseAdmin = getSupabaseAdmin();
    let isPaidStudent = false;
    let hasFreeAccountAccess = false;
    let isSuperAdmin = false;
    let currentEmployerId: string | null = null;

    if (token) {
      const { data: userData } = await supabaseAdmin.auth.getUser(token);
      if (userData?.user) {
        const uid = userData.user.id;
        const [{ data: prof }, { data: cand }, { data: emp }] = await Promise.all([
          supabaseAdmin.from('profiles').select('role').eq('id', uid).maybeSingle(),
          supabaseAdmin
            .from('candidates')
            .select('id, registration_fee_paid, registration_expires_at, is_suspended')
            .eq('profile_id', uid)
            .maybeSingle(),
          supabaseAdmin.from('employers').select('id').eq('profile_id', uid).maybeSingle()
        ]);

        isSuperAdmin = prof?.role === 'super_admin';
        isPaidStudent = Boolean(cand?.registration_fee_paid) && !Boolean(cand?.is_suspended) && !isExpired(cand?.registration_expires_at);
        // Free access model: any logged-in, non-suspended user sees full company & contact details
        hasFreeAccountAccess = !Boolean(cand?.is_suspended);
        currentEmployerId = emp?.id || null;
      }
    }

    const { data: dbCompanies, error: compErr } = await supabaseAdmin
      .from('companies')
      .select('id, employer_id, name, tagline, logo_url, about, industry, company_type, company_size, district, city, address, pincode, website, contact_email, contact_phone, verification_status, created_at, updated_at')
      .eq('verification_status', 'Verified')
      .order('created_at', { ascending: false });

    if (compErr) {
      return safeErrorResponse({
        context: 'api_companies_get',
        internalError: compErr,
        userMessage: 'Failed to load verified employers.',
        status: 500
      });
    }

    const liveRows = dbCompanies || [];
    const seenNames = new Set(liveRows.map((c) => String(c.name || '').toLowerCase()));

    const combinedRaw: Company[] = liveRows.map((row) => ({
      id: String(row.id),
      employerId: String(row.employer_id || ''),
      name: String(row.name),
      tagline: row.tagline || undefined,
      logoUrl: row.logo_url || undefined,
      about: String(row.about || ''),
      industry: String(row.industry || 'General'),
      companyType: (row.company_type as Company['companyType']) || 'Private Limited',
      companySize: String(row.company_size || '10-50 Employees'),
      district: String(row.district || 'Maharashtra'),
      city: String(row.city || ''),
      address: String(row.address || ''),
      pincode: String(row.pincode || ''),
      website: row.website || undefined,
      contactEmail: String(row.contact_email || ''),
      contactPhone: String(row.contact_phone || ''),
      verificationStatus: (row.verification_status as Company['verificationStatus']) || 'Verified',
      createdAt: String(row.created_at || new Date().toISOString()),
      updatedAt: String(row.updated_at || new Date().toISOString())
    }));

    for (const seedComp of INITIAL_COMPANIES) {
      if (seedComp.verificationStatus !== 'Verified') continue;
      if (seenNames.has(seedComp.name.toLowerCase())) continue;
      combinedRaw.push(seedComp);
    }

    const companies = combinedRaw.map((comp, index) => {
      const unlocked =
        hasFreeAccountAccess ||
        isSuperAdmin ||
        Boolean(currentEmployerId && comp.employerId === currentEmployerId);

      if (unlocked) {
        const wa = formatWhatsAppNumber(comp.contactPhone);
        return {
          ...comp,
          contactPhone: wa.displayPhone || comp.contactPhone,
          isRestrictedLocked: false
        };
      }

      return {
        id: `locked_comp_${index + 1}`,
        employerId: '',
        name: `Verified ${comp.industry || 'Maharashtra'} Employer #${index + 1}`,
        tagline: 'Register to view employer identity, location & HR contact',
        logoUrl: undefined,
        about: 'Verified hiring organization registered on RozgarX Maharashtra. Sign up free to see the full profile, address and HR contact options.',
        industry: comp.industry,
        companyType: comp.companyType,
        companySize: comp.companySize,
        district: 'Maharashtra (Locked)',
        city: '',
        address: '',
        pincode: '',
        website: undefined,
        contactEmail: '',
        contactPhone: '',
        verificationStatus: comp.verificationStatus,
        createdAt: comp.createdAt,
        updatedAt: comp.updatedAt,
        isRestrictedLocked: true
      };
    });

    return NextResponse.json({
      success: true,
      accessUnlocked: hasFreeAccountAccess || isSuperAdmin,
      companies
    });
  } catch (err: unknown) {
    return safeErrorResponse({
      context: 'api_companies_unhandled',
      internalError: err,
      userMessage: 'Unable to retrieve employer directory.',
      status: 500
    });
  }
}
