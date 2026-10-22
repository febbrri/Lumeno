import type { Tenant } from '@/domain/tenants';
import type { EntitlementSource, SubscriptionStatus } from '@/domain/entitlements';
import type { QuotaFeatureCode } from '@/domain/quotas';

export interface TenantQuotaUsage {
  featureCode: QuotaFeatureCode;
  label: string;
  unit: string;
  used: number;
  limit: number | null;
  unlimited: boolean;
  configured: boolean;
  percentUsed: number | null;
  source: EntitlementSource;
}

export interface TenantDetailAdmin {
  id: string;
  name: string;
  email: string;
}

export interface TenantDetailSubscription {
  id: string;
  planId: string;
  planName: string | null;
  status: SubscriptionStatus;
  priceSnapshot: number | null;
  billingCycleSnapshot: string | null;
  startDate: Date;
  endDate: Date;
}

export interface TenantDetail {
  tenant: Tenant;
  admin: TenantDetailAdmin | null;
  subscription: TenantDetailSubscription | null;
  quotas: TenantQuotaUsage[];
}
