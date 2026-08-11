import { AppError } from '@/domain/errors';
import { TenantRepository } from '@/infrastructure/repositories/TenantRepository';

export interface TenantProfile {
  name: string;
  logoUrl: string | null;
  description: string | null;
}

export class GetTenantProfileUseCase {
  constructor(private tenantRepository: TenantRepository) {}

  async execute(tenantId: string): Promise<TenantProfile> {
    const tenant = await this.tenantRepository.findById(tenantId);

    if (!tenant) {
      throw new AppError('Tenant tidak ditemukan', 404);
    }

    return {
      name: tenant.name,
      logoUrl: tenant.logoUrl,
      description: tenant.description,
    };
  }
}
