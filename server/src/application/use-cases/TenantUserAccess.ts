import { AppError } from '@/domain/errors';
import { isManagedRole } from '@/domain/users';
import type { ManagedUserRole, TenantUserListItem, UserStatus } from '@/domain/users';

export interface ManagedUserRecord {
  id: string;
  tenantId: string;
  name: string;
  email: string;
  role: string;
  status: UserStatus;
  createdAt: Date | null;
}

export interface ManagedUserFinder {
  findById(id: string): Promise<ManagedUserRecord | null>;
}

export interface ManagedUser extends ManagedUserRecord {
  role: ManagedUserRole;
}

export async function findManagedUser(finder: ManagedUserFinder, tenantId: string, userId: string): Promise<ManagedUser> {
  const user = await finder.findById(userId);
  if (!user || user.tenantId !== tenantId || !isManagedRole(user.role)) {
    throw new AppError('Pengguna tidak ditemukan di tenant ini', 404);
  }
  return { ...user, role: user.role };
}

export function toListItem(user: ManagedUser): TenantUserListItem {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    status: user.status,
    createdAt: user.createdAt,
  };
}
