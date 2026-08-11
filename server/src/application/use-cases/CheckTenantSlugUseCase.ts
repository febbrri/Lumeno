import { TenantRepository } from '@/infrastructure/repositories/TenantRepository';

export interface CheckTenantSlugResult {
  slug: string;
  available: boolean;
}

export class CheckTenantSlugUseCase {
  constructor(private tenantRepository: TenantRepository) {}

  async execute(slug: string): Promise<CheckTenantSlugResult> {
    const existing = await this.tenantRepository.findBySlug(slug);

    return {
      slug,
      available: !existing,
    };
  }
}
