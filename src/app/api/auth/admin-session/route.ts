import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/src/lib/otpServer';
import { checkRateLimit } from '@/src/lib/rateLimit';
import { safeErrorResponse } from '@/src/lib/safeError';

const ADMIN_COOKIE_NAME = 'mahajobs_admin_token';

/**
 * POST /api/auth/admin-session
 * Verifies a Supabase Auth access token and confirms super_admin role in PostgreSQL
 * before issuing an HttpOnly session cookie for /admin Edge middleware.
 */
export async function POST(req: NextRequest) {
  try {
    const rateLimit = await checkRateLimit(req, {
      action: 'admin_session_login',
      maxAttempts: 15,
      windowSeconds: 900
    });
    if (!rateLimit.allowed && rateLimit.response) {
      return rateLimit.response;
    }

    const authHeader = req.headers.get('authorization') || '';
    let token = authHeader.toLowerCase().startsWith('bearer ')
      ? authHeader.slice(7).trim()
      : '';

    if (!token) {
      const body = await req.json().catch(() => null);
      if (body && typeof body.accessToken === 'string') {
        token = body.accessToken.trim();
      }
    }

    if (!token) {
      return NextResponse.json(
        { success: false, error: 'Authentication token is required.' },
        { status: 401 }
      );
    }

    const supabaseAdmin = getSupabaseAdmin();
    const { data: userData, error: authError } = await supabaseAdmin.auth.getUser(token);

    if (authError || !userData?.user) {
      return NextResponse.json(
        { success: false, error: 'Invalid or expired authentication session.' },
        { status: 401 }
      );
    }

    const { data: profile, error: profileError } = await supabaseAdmin
      .from('profiles')
      .select('id, role')
      .eq('id', userData.user.id)
      .maybeSingle();

    if (profileError) {
      return safeErrorResponse({
        context: 'admin_session_profile_lookup',
        internalError: profileError,
        userMessage: 'Unable to verify administrator privileges.',
        status: 500
      });
    }

    if (!profile || profile.role !== 'super_admin') {
      return NextResponse.json(
        { success: false, error: 'Forbidden: Super Administrator privileges are required.' },
        { status: 403 }
      );
    }

    const response = NextResponse.json({
      success: true,
      role: 'super_admin'
    });

    response.cookies.set({
      name: ADMIN_COOKIE_NAME,
      value: token,
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 8 // 8 hours
    });

    return response;
  } catch (err: unknown) {
    return safeErrorResponse({
      context: 'admin_session_post',
      internalError: err,
      userMessage: 'Failed to initialize administrator session.',
      status: 500
    });
  }
}

/**
 * DELETE /api/auth/admin-session
 * Clears HttpOnly administrator session cookies on logout.
 */
export async function DELETE() {
  const response = NextResponse.json({ success: true });

  response.cookies.set({
    name: ADMIN_COOKIE_NAME,
    value: '',
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 0
  });

  response.cookies.set({
    name: 'mahajobs_admin_session',
    value: '',
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 0
  });

  return response;
}
