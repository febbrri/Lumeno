import bcrypt from 'bcrypt';
import { AppError } from '@/domain/errors';
import { TenantRepository } from '@/infrastructure/repositories/TenantRepository';
import { UserRepository } from '@/infrastructure/repositories/UserRepository';
import type { CreateTenantWithAdminInput, CreateTenantWithAdminResult } from '@/domain/tenants';

const SALT_ROUNDS = 10;

export class CreateTenantWithAdminUseCase {
  constructor(
    private tenantRepository: TenantRepository,
    private userRepository: UserRepository
  ) {}

  async execute(data: CreateTenantWithAdminInput): Promise<CreateTenantWithAdminResult> {
    const existingTenant = await this.tenantRepository.findBySlug(data.slug);
    if (existingTenant) {
      throw new AppError(`Slug '${data.slug}' sudah dipakai tenant lain`, 409);
    }

    const existingUser = await this.userRepository.findByEmail(data.adminEmail);
    if (existingUser) {
      throw new AppError(`Email '${data.adminEmail}' sudah terdaftar`, 409);
    }

    const passwordHash = await bcrypt.hash(data.adminPassword, SALT_ROUNDS);

    const { tenant, admin } = await this.tenantRepository.createWithAdmin(
      {
        name: data.name,
        slug: data.slug,
        logoUrl: data.logoUrl ?? null,
        description: data.description ?? null,
      },
      {
        name: data.adminName,
        email: data.adminEmail,
        passwordHash,
      }
    );

    return { tenant, admin };
  }
}
