export type UserRole = 'super_admin' | 'tenant_admin' | 'teacher' | 'student';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  tenantId: string | null;
  tenantSlug: string | null;
  role: UserRole;
}
