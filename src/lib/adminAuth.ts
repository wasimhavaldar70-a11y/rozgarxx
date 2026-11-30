import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseAdmin } from './otpServer';
import { safeErrorResponse } from './safeError';

export const ADMIN_COOKIE_NAME = 'mahajobs_admin_token';

export async function requireAuthenticatedUser(req: NextRequest) {
  const authHeader = req.headers.get('authorization') || '';
  const bearerToken = authHeader.toLowerCase().startsWith('bearer ')
    ? authHeader.slice(7).trim()
    : '';
  const cookieToken = req.cookies.get(ADMIN_COOKIE_NAME)?.value?.trim() || '';
  const token = bearerToken || cookieToken;

  if (!token) {
    return {
      user: null,
      token: '',
      errorResponse: NextResponse.json(
        { success: false, error: 'Authentication required.' },
        { status: 401 }
      )
    };
  }

  const supabaseAdmin = getSupabaseAdmin();
  const { data: userData, error: authError } = await supabaseAdmin.auth.getUser(token);
  if (authError || !userData?.user) {
    return {
      user: null,
      token: '',
      errorResponse: NextResponse.json(
        { success: false, error: 'Invalid or expired authentication session.' },
        { status: 401 }
      )
    };
  }

  return { user: userData.user, token, errorResponse: null };
}

export async function requireSuperAdmin(req: NextRequest) {
  const auth = await requireAuthenticatedUser(req);
  if (!auth.user || auth.errorResponse) {
    return { user: null, profile: null, errorResponse: auth.errorResponse! };
  }

  const supabaseAdmin = getSupabaseAdmin();
  const { data: profile, error: profileError } = await supabaseAdmin
    .from('profiles')
    .select('id, role, full_name, email')
    .eq('id', auth.user.id)
    .maybeSingle();

  if (profileError) {
    return {
      user: null,
      profile: null,
      errorResponse: safeErrorResponse({
        context: 'super_admin_profile_lookup',
        internalError: profileError,
        userMessage: 'Unable to verify administrator privileges.',
        status: 500
      })
    };
  }

  if (!profile || profile.role !== 'super_admin') {
    return {
      user: null,
      profile: null,
      errorResponse: NextResponse.json(
        { success: false, error: 'Forbidden: Super Administrator privileges are required.' },
        { status: 403 }
      )
    };
  }

  return { user: auth.user, profile, errorResponse: null };
}
