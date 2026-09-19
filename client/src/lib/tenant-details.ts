import { fetchApi } from '@/lib/api';

export interface TenantSummary {
  id: string;
  name: string;
  slug: string;
  logoUrl: string | null;
  status: 'ACTIVE' | 'SUSPENDED';
  planName: string | null;
}

interface TenantListResponse {
  data: {
    items: TenantSummary[];
    pagination: { totalPages: number };
  };
}

// GET /tenants/:id/profile does not expose slug. GET /tenants does, but
// supports name/slug search rather than an ID filter. Always match by ID,
// including when multiple tenants share a name or span several pages.
export async function findTenantSummary(
  tenantId: string,
  tenantName: string,
  signal?: AbortSignal,
): Promise<TenantSummary | null> {
  let page = 1;
  let totalPages = 1;
  do {
    const query = new URLSearchParams({ page: String(page), limit: '100' });
    if (tenantName.trim()) query.set('search', tenantName.trim());
    const response: TenantListResponse = await fetchApi(`/tenants?${query}`, { signal });
    const tenant = response.data.items.find((item) => item.id === tenantId);
    if (tenant) return tenant;
    totalPages = response.data.pagination.totalPages;
    page++;
  } while (page <= totalPages);
  return null;
}
