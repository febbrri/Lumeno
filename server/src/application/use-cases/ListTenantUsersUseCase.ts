import { UserRepository } from '@/infrastructure/repositories/UserRepository';
import { USER_GROUP_ROLES, MANAGED_USER_ROLES } from '@/domain/users';
import type { ManagedUserRole, TenantUserListItem, UserGroup, UserStatus } from '@/domain/users';

export interface ListTenantUsersInput {
  tenantId: string;
  group?: UserGroup | undefined;
  status?: UserStatus | undefined;
  search?: string | undefined;
  page?: number | undefined;
  limit?: number | undefined;
}

export interface ListTenantUsersResult {
  items: TenantUserListItem[];
  counts: { all: number; students: number; mentors: number; staff: number };
  pagination: { currentPage: number; totalPages: number; totalItems: number; limit: number };
}

const MAX_LIMIT = 100;
const DEFAULT_LIMIT = 20;

export class ListTenantUsersUseCase {
  constructor(private userRepository: UserRepository) {}

  async execute(input: ListTenantUsersInput): Promise<ListTenantUsersResult> {
    const page = input.page && input.page > 0 ? Math.floor(input.page) : 1;
    const limit = input.limit && input.limit > 0 ? Math.min(Math.floor(input.limit), MAX_LIMIT) : DEFAULT_LIMIT;
    const roles: readonly ManagedUserRole[] = input.group ? USER_GROUP_ROLES[input.group] : MANAGED_USER_ROLES;

    const [{ items, totalItems }, byRole] = await Promise.all([
      this.userRepository.listByTenant({
        tenantId: input.tenantId,
        roles,
        status: input.status,
        search: input.search,
        page,
        limit,
      }),
      this.userRepository.countByRole(input.tenantId),
    ]);

    const students = byRole.student;
    const mentors = byRole.teacher;
    const staff = byRole.tenant_admin;

    return {
      items,
      counts: { all: students + mentors + staff, students, mentors, staff },
      pagination: { currentPage: page, totalPages: Math.max(1, Math.ceil(totalItems / limit)), totalItems, limit },
    };
  }
}
