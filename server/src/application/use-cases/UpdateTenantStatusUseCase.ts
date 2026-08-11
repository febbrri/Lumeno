import { AppError } from '@/domain/errors';
import { TenantRepository } from '@/infrastructure/repositories/TenantRepository';
import type { Tenant, TenantStatus } from '@/domain/tenants';

export class UpdateTenantStatusUseCase {
  constructor(private tenantRepository: TenantRepository) {}

  async execute(tenantId: string, newStatus: TenantStatus): Promise<Tenant> {
    const tenant = await this.tenantRepository.findById(tenantId);

    if (!tenant) {
      throw new AppError('Tenant tidak ditemukan', 404);
    }

    return this.tenantRepository.updateStatus(tenantId, newStatus);
  }
}
