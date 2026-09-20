import { fetchApi } from '@/lib/api';

export type TenantDisplayStatus = 'ACTIVE' | 'SUSPENDED';

export function tenantDisplayStatus(tenantStatus: string): TenantDisplayStatus | null {
  return tenantStatus === 'ACTIVE' || tenantStatus === 'SUSPENDED' ? tenantStatus : null;
}

export async function changeTenantStatus(tenantId: string, status: TenantDisplayStatus) {
  // Access changes must not silently activate a trial or canceled subscription.
  await fetchApi(`/tenants/${tenantId}/status`, {
    method: 'PATCH', body: JSON.stringify({ status }),
  });
}
