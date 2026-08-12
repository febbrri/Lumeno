export type UserRole = 'super_admin' | 'tenant_admin' | 'teacher' | 'student';

export interface AuthUser {
  id: string;
  email: string;
  tenantId: string | null;
  role: UserRole;
}
