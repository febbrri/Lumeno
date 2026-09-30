import { AppError } from '@/domain/errors';
import { TenantRepository } from '@/infrastructure/repositories/TenantRepository';
import type { Tenant, TenantStatus } from '@/domain/tenants';

export interface TenantStatusPublisher {
  set(tenantId: string, status: TenantStatus): Promise<void>;
}

export class UpdateTenantStatusUseCase {
  constructor(
    private tenantRepository: TenantRepository,
    private statusCache?: TenantStatusPublisher
  ) {}

  async execute(tenantId: string, newStatus: TenantStatus): Promise<Tenant> {
    const tenant = await this.tenantRepository.findById(tenantId);

    if (!tenant) {
      throw new AppError('Tenant tidak ditemukan', 404);
    }

    const updated = await this.tenantRepository.updateStatus(tenantId, newStatus);

    // Biar suspend/aktif langsung berlaku di requireAuth, gak nunggu TTL cache habis.
    await this.statusCache?.set(tenantId, updated.status);

    return updated;
  }
}
