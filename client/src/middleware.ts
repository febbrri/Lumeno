import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

const AUTH_ROUTES = ['/login'];



const TENANT_DASHBOARD_PATTERN = /^\/([^/]+)\/dashboard(?:\/.*)?$/;

interface SessionUser {
  role?: string;
  tenantSlug?: string | null;
}

function parseUserCookie(raw: string | undefined): SessionUser | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as SessionUser;
  } catch {
    return null;
  }
}


function clearSession(response: NextResponse) {
  response.cookies.delete('token');
  response.cookies.delete('user');
  return response;
}

function ownDashboardOrLogin(request: NextRequest, user: SessionUser) {
  if (user.tenantSlug) {
    return NextResponse.redirect(new URL(`/${user.tenantSlug}/dashboard`, request.url));
  }
  return clearSession(NextResponse.redirect(new URL('/login', request.url)));
}

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const token = request.cookies.get('token')?.value;
  const userCookieRaw = request.cookies.get('user')?.value;

  const isSuperadminRoute = pathname.startsWith('/superadmin');
  const tenantDashboardMatch = pathname.match(TENANT_DASHBOARD_PATTERN);
  const isTenantDashboardRoute = Boolean(tenantDashboardMatch) && tenantDashboardMatch![1] !== 'superadmin';
  const isProtectedRoute = isSuperadminRoute || isTenantDashboardRoute;
  const isAuthRoute = AUTH_ROUTES.some(route => pathname.startsWith(route));

  
  if (isProtectedRoute && !token) {
    return NextResponse.redirect(new URL('/login', request.url));
  }

  
  if (isAuthRoute && token && userCookieRaw) {
    const user = parseUserCookie(userCookieRaw);
    if (!user) {
      return clearSession(NextResponse.next());
    }
    if (user.role === 'super_admin') {
      return NextResponse.redirect(new URL('/superadmin/dashboard', request.url));
    }
    if (user.tenantSlug) {
      return NextResponse.redirect(new URL(`/${user.tenantSlug}/dashboard`, request.url));
    }
    
    return clearSession(NextResponse.next());
  }

  
  if (isSuperadminRoute && token && userCookieRaw) {
    const user = parseUserCookie(userCookieRaw);
    if (!user) {
      return clearSession(NextResponse.redirect(new URL('/login', request.url)));
    }
    if (user.role !== 'super_admin') {
      return ownDashboardOrLogin(request, user);
    }
  }

  
  
  if (isTenantDashboardRoute && token && userCookieRaw) {
    const user = parseUserCookie(userCookieRaw);
    if (!user) {
      return clearSession(NextResponse.redirect(new URL('/login', request.url)));
    }
    if (user.role !== 'super_admin') {
      const urlTenantSlug = tenantDashboardMatch![1];
      if (!user.tenantSlug || user.tenantSlug !== urlTenantSlug) {
        return ownDashboardOrLogin(request, user);
      }
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|images).*)'],
};

