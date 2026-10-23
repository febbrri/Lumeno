export type UserRole = 'super_admin' | 'tenant_admin' | 'curriculum' | 'teacher' | 'student';

export const USER_STATUS_VALUES = ['active', 'inactive'] as const;
export type UserStatus = (typeof USER_STATUS_VALUES)[number];

export const MANAGED_USER_ROLES = ['student', 'teacher', 'curriculum', 'tenant_admin'] as const;
export type ManagedUserRole = (typeof MANAGED_USER_ROLES)[number];

export const USER_GROUP_VALUES = ['students', 'mentors', 'staff'] as const;
export type UserGroup = (typeof USER_GROUP_VALUES)[number];

export const USER_GROUP_ROLES: Record<UserGroup, readonly ManagedUserRole[]> = {
  students: ['student'],
  mentors: ['teacher'],
  staff: ['tenant_admin', 'curriculum'],
};

export const STAFF_LEVEL_ROLES: readonly ManagedUserRole[] = ['teacher', 'curriculum', 'tenant_admin'];

export function isManagedRole(role: string): role is ManagedUserRole {
  return (MANAGED_USER_ROLES as readonly string[]).includes(role);
}

export interface User {
  id: string;
  tenantId: string;
  name: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  createdAt: Date | null;
}

export interface TenantUserListItem {
  id: string;
  name: string;
  email: string;
  role: ManagedUserRole;
  status: UserStatus;
  createdAt: Date | null;
}

export interface ListTenantUsersParams {
  tenantId: string;
  roles: readonly ManagedUserRole[];
  status?: UserStatus | undefined;
  search?: string | undefined;
  page: number;
  limit: number;
}

export interface UpdateUserInput {
  name?: string | undefined;
  email?: string | undefined;
  role?: ManagedUserRole | undefined;
}

export interface CreateAdminUserInput {
  name: string;
  email: string;
  passwordHash: string;
}
