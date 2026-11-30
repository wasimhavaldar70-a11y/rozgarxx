import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

function extractJwtFromCookie(rawValue?: string): string {
  if (!rawValue) return '';
  let jwt = rawValue.trim();
  if (jwt.startsWith('base64-')) {
    try {
      jwt = atob(jwt.slice(7));
    } catch {
      return '';
    }
  }
  if (jwt.startsWith('[') || jwt.startsWith('{')) {
    try {
      const parsed = JSON.parse(jwt);
      jwt = Array.isArray(parsed) ? String(parsed[0] || '') : String(parsed?.access_token || '');
    } catch {
      return '';
    }
  }
  return jwt.includes('.') ? jwt : '';
}

function getSupabaseProjectRef(supabaseUrl: string): string {
  try {
    const hostname = new URL(supabaseUrl).hostname;
    return hostname.split('.')[0] || '';
  } catch {
    return '';
  }
}

async function verifySuperAdminToken(jwt: string): Promise<boolean> {
  if (!jwt) return false;

  // Reject malformed or locally expired tokens before hitting Supabase Auth
  try {
    const parts = jwt.split('.');
    if (parts.length !== 3) return false;
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const payload = JSON.parse(atob(base64));
    if (payload.exp && payload.exp * 1000 < Date.now()) {
      return false;
    }
  } catch {
    return false;
  }

  const supabaseUrl = (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || '').trim();
  const secretKey = (process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  const anonKey = (process.env.SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || '').trim();

  if (!supabaseUrl || !secretKey || (!anonKey && !secretKey)) {
    return false;
  }

  try {
    // 1. Cryptographically verify JWT against Supabase Auth server
    const userRes = await fetch(`${supabaseUrl}/auth/v1/user`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${jwt}`,
        apikey: secretKey || anonKey
      },
      cache: 'no-store'
    });

    if (!userRes.ok) {
      return false;
    }

    const userData = (await userRes.json().catch(() => null)) as { id?: string } | null;
    if (!userData?.id) {
      return false;
    }

    // 2. Verify authoritative super_admin role in PostgreSQL profiles table (never user_metadata)
    const profileRes = await fetch(
      `${supabaseUrl}/rest/v1/profiles?id=eq.${encodeURIComponent(userData.id)}&select=role`,
      {
        method: 'GET',
        headers: {
          apikey: secretKey,
          Authorization: `Bearer ${secretKey}`
        },
        cache: 'no-store'
      }
    );

    if (!profileRes.ok) {
      return false;
    }

    const profiles = (await profileRes.json().catch(() => [])) as Array<{ role?: string }>;
    return profiles?.[0]?.role === 'super_admin';
  } catch {
    return false;
  }
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const supabaseUrl = (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || '').trim();
  const projectRef = getSupabaseProjectRef(supabaseUrl);

  // -------------------------------------------------------------
  // SERVER-SIDE EDGE ROUTE PROTECTION FOR /admin & /admin-dashboard
  // -------------------------------------------------------------
  if (pathname.startsWith('/admin') || pathname.startsWith('/admin-dashboard')) {
    const isLoginRoute =
      pathname === '/admin/login' ||
      pathname === '/admin/login/' ||
      pathname === '/admin-login' ||
      pathname === '/admin-login/';

    if (!isLoginRoute) {
      const adminCookie = request.cookies.get('mahajobs_admin_token')?.value;
      const supabaseCookieName = projectRef ? `sb-${projectRef}-auth-token` : '';
      const supabaseAuth =
        (supabaseCookieName ? request.cookies.get(supabaseCookieName)?.value : undefined) ||
        request.cookies.get('sb-access-token')?.value ||
        request.cookies.get('sb-auth-token')?.value;

      const candidateJwt = extractJwtFromCookie(adminCookie) || extractJwtFromCookie(supabaseAuth);
      const isAuthorizedAdmin = await verifySuperAdminToken(candidateJwt);

      if (!isAuthorizedAdmin) {
        const accept = request.headers.get('accept') || '';
        if (accept.includes('application/json')) {
          return NextResponse.json(
            { success: false, error: 'Unauthorized: Super Administrator privileges required.' },
            { status: 401 }
          );
        }

        const loginUrl = new URL('/admin/login', request.url);
        return NextResponse.redirect(loginUrl);
      }
    }
  }

  const response = NextResponse.next();
  const isProd = process.env.NODE_ENV === 'production';

  // Defense-in-depth: Set security headers on all Edge responses
  response.headers.set('X-Frame-Options', 'DENY');
  response.headers.set('X-Content-Type-Options', 'nosniff');
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  response.headers.set('X-XSS-Protection', '1; mode=block');
  response.headers.set('Strict-Transport-Security', 'max-age=63072000; includeSubDomains; preload');
  response.headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()');
  response.headers.set(
    'Content-Security-Policy',
    [
      "default-src 'self'",
      isProd
        ? "script-src 'self' 'unsafe-inline'"
        : "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob: https://images.unsplash.com https://*.supabase.co https://*.googleusercontent.com",
      "font-src 'self' data:",
      "connect-src 'self' https://*.supabase.co wss://*.supabase.co",
      "frame-ancestors 'none'",
      "base-uri 'self'",
      "form-action 'self'"
    ].join('; ')
  );

  return response;
}

export const config = {
  matcher: [
    /*
     * Match all request paths except:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - public files (images, svg, etc.)
     */
    '/((?!_next/static|_next/image|favicon.ico).*)'
  ]
};
