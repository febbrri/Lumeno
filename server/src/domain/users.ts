export type UserRole = 'super_admin' | 'tenant_admin' | 'teacher' | 'student';

export interface User {
  id: string;
  tenantId: string;
  name: string;
  email: string;
  role: UserRole;
  createdAt: Date | null;
}

export interface CreateAdminUserInput {
  name: string;
  email: string;
  passwordHash: string;
}
