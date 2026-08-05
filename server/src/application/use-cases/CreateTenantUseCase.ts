import { TenantRepository } from '@/infrastructure/repositories/TenantRepository';
import type { Tenant, CreateTenantInput } from '@/domain/tenants';

export class CreateTenantUseCase {
  private tenantRepository: TenantRepository;

  constructor(tenantRepository: TenantRepository) {
    this.tenantRepository = tenantRepository;
  }

  async execute(data: CreateTenantInput): Promise<Tenant> {
    const existingTenant = await this.tenantRepository.findBySlug(data.slug);

    if (existingTenant) {
      throw new Error(`Gagal: Tenant dengan slug '${data.slug}' sudah terdaftar!`);
    }

    const newTenant = await this.tenantRepository.create(data);

    return newTenant;
  }
}