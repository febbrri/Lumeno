import Cookies from 'js-cookie';

export type UserRole = 'super_admin' | 'tenant_admin' | 'teacher' | 'student';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  tenantId: string | null;
  tenantSlug: string | null;
}

export function getUser(): AuthUser | null {
  const userCookie = Cookies.get('user');
  if (!userCookie) return null;
  try {
    return JSON.parse(userCookie) as AuthUser;
  } catch {
    return null;
  }
}

export function logout(redirectTo = '/login') {
  Cookies.remove('token');
  Cookies.remove('user');
  window.location.href = redirectTo;
}

