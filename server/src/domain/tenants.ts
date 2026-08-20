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

// Dipakai Use Case ListTenants - satu baris tabel di Layar Tenant
// Management, termasuk nama plan (kalau ada) dari LEFT JOIN subscriptions+plans.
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
}

// Dipakai Use Case UpdateTenant - buat aksi "Edit" di Layar Tenant Management.
// Sengaja gak termasuk slug/status: slug itu identifier stabil (ganti slug
// beresiko ngerusak link yang udah dibagi), status punya use case sendiri
// (UpdateTenantStatus) biar audit trail-nya jelas kenapa tenant di-suspend.
export interface UpdateTenantInput {
  name?: string | undefined;
  logoUrl?: string | null | undefined;
  description?: string | null | undefined;
}
