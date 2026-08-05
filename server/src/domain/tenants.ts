export interface Tenant {
  id: string;
  name: string;
  slug: string;
  createdAt: Date | null;
}

export interface CreateTenantInput {
  name: string;
  slug: string;
}