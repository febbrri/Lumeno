import type { User } from '@/domain/users';

export type TenantStatus = 'ACTIVE' | 'SUSPENDED';

export interface Tenant {
  id: string;
  name: string;
  slug: string;
  logoUrl: string | null;
  description: string | null;
  status: TenantStatus;
  storageUsedMb: number;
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
  planId: string;
}

export interface CreateTenantWithAdminResult {
  tenant: Tenant;
  admin: User;
}

export interface TenantListItem {
  id: string;
  name: string;
  slug: string;
  logoUrl: string | null;
  status: TenantStatus;
  createdAt: Date | null;
  planName: string | null;
}

export interface ListTenantsParams {
  page: number;
  limit: number;
  search?: string | undefined;
  status?: TenantStatus | undefined;
  sort?: 'name_asc' | 'name_desc' | 'created_asc' | 'created_desc' | undefined;
}

export interface UpdateTenantInput {
  name?: string | undefined;
  logoUrl?: string | null | undefined;
  description?: string | null | undefined;
}
