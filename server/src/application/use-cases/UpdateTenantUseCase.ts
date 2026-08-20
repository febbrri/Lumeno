import { AppError } from '@/domain/errors';
import { TenantRepository } from '@/infrastructure/repositories/TenantRepository';
import type { Tenant, UpdateTenantInput } from '@/domain/tenants';

export class UpdateTenantUseCase {
  constructor(private tenantRepository: TenantRepository) {}

  async execute(tenantId: string, data: UpdateTenantInput): Promise<Tenant> {
    const existing = await this.tenantRepository.findById(tenantId);
    if (!existing) {
      throw new AppError('Tenant tidak ditemukan', 404);
    }

    return this.tenantRepository.updateInfo(tenantId, data);
  }
}
