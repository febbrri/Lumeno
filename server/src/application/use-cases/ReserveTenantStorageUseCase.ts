import { AppError } from '@/domain/errors';
import { TenantRepository } from '@/infrastructure/repositories/TenantRepository';
import { EntitlementService } from '@/application/services/EntitlementService';
import { QUOTA_FEATURE_CODES } from '@/domain/quotas';
import type { Tenant } from '@/domain/tenants';

const MB_PER_GB = 1024;

export interface ReserveTenantStorageInput {
  tenantId: string;
  additionalMb: number;
}

/**
 * Dipanggil SEBELUM sebuah file disimpan (mis. lewat webhook/lifecycle hook dari
 * Strapi, atau upload endpoint lain) buat mastiin tenant belum ngelewatin
 * STORAGE_LIMIT_GB. Kalau lolos, langsung nambahin storageUsedMb tenant.
 */
export class ReserveTenantStorageUseCase {
  constructor(
    private tenantRepository: TenantRepository,
    private entitlementService: EntitlementService
  ) {}

  async execute(input: ReserveTenantStorageInput): Promise<Tenant> {
    const tenant = await this.tenantRepository.findById(input.tenantId);
    if (!tenant) {
      throw new AppError('Tenant tidak ditemukan', 404);
    }

    const projectedGb = (tenant.storageUsedMb + input.additionalMb) / MB_PER_GB;

    const quota = await this.entitlementService.checkQuota(
      input.tenantId,
      QUOTA_FEATURE_CODES.STORAGE_LIMIT_GB,
      projectedGb
    );

    if (!quota.allowed) {
      const message =
        quota.limit === 0
          ? `Tenant ini belum punya kuota "${QUOTA_FEATURE_CODES.STORAGE_LIMIT_GB}" pada plan-nya saat ini`
          : `Storage tenant bakal melebihi batas (${quota.limit} GB). Upload ditolak.`;
      throw new AppError(message, 403);
    }

    return this.tenantRepository.incrementStorageUsage(input.tenantId, input.additionalMb);
  }
}
