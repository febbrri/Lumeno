export type UserRole = 'super_admin' | 'tenant_admin' | 'curriculum' | 'teacher' | 'student';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  tenantId: string | null;
  tenantSlug: string | null;
  role: UserRole;
}
