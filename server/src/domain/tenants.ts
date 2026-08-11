import type { User } from '@/domain/users';

export type TenantStatus = 'ACTIVE' | 'SUSPENDED';

export interface Tenant {
  id: string;
  name: string;
  slug: string;
  logoUrl: string | null;
  description: string | null;
  status: TenantStatus;
  createdAt: Date | null;
}

export interface CreateTenantInput {
  name: string;
  slug: string;
  logoUrl?: string | null | undefined;
  description?: string | null | undefined;
}

export interface CreateTenantWithAdminInput {
  name: string;
  slug: string;
  logoUrl?: string | null | undefined;
  description?: string | null | undefined;
  adminName: string;
  adminEmail: string;
  adminPassword: string;
}

export interface CreateTenantWithAdminResult {
  tenant: Tenant;
  admin: User;
}
