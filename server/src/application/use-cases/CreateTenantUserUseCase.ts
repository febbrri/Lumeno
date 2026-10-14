import bcrypt from 'bcrypt';
import { AppError } from '@/domain/errors';
import { TenantRepository } from '@/infrastructure/repositories/TenantRepository';
import { UserRepository } from '@/infrastructure/repositories/UserRepository';
import { EntitlementService } from '@/application/services/EntitlementService';
import { QUOTA_FEATURE_CODES } from '@/domain/quotas';
import { STAFF_LEVEL_ROLES } from '@/domain/users';
import type { ManagedUserRole, TenantUserListItem } from '@/domain/users';

const SALT_ROUNDS = 10;

export interface CreateTenantUserInput {
  tenantId: string;
  name: string;
  email: string;
  password: string;
  role: ManagedUserRole;
}

export class CreateTenantUserUseCase {
  constructor(
    private tenantRepository: TenantRepository,
    private userRepository: UserRepository,
    private entitlementService: EntitlementService
  ) {}

  async execute(input: CreateTenantUserInput): Promise<TenantUserListItem> {
    const tenant = await this.tenantRepository.findById(input.tenantId);
    if (!tenant) {
      throw new AppError('Tenant tidak ditemukan', 404);
    }

    const existing = await this.userRepository.findByEmail(input.email);
    if (existing) {
      throw new AppError(`Email '${input.email}' sudah terdaftar`, 409);
    }

    if (STAFF_LEVEL_ROLES.includes(input.role)) {
      const currentStaffCount = await this.userRepository.countStaffByTenant(input.tenantId);
      await this.entitlementService.assertWithinQuota(
        input.tenantId,
        QUOTA_FEATURE_CODES.MAX_ADMIN_ROLES,
        currentStaffCount + 1,
        'akun internal tenant (MAX_ADMIN_ROLES)'
      );
    }

    const passwordHash = await bcrypt.hash(input.password, SALT_ROUNDS);
    const created = await this.userRepository.create({
      tenantId: input.tenantId,
      name: input.name,
      email: input.email,
      passwordHash,
      role: input.role,
    });

    return {
      id: created.id,
      name: created.name,
      email: created.email,
      role: input.role,
      status: created.status,
      createdAt: created.createdAt,
    };
  }
}
