import bcrypt from 'bcrypt';
import { AppError } from '@/domain/errors';
import { UserRepository } from '@/infrastructure/repositories/UserRepository';
import { EntitlementService } from '@/application/services/EntitlementService';
import { QUOTA_FEATURE_CODES } from '@/domain/quotas';
import type { UserWithPasswordHash } from '@/infrastructure/repositories/UserRepository';

const SALT_ROUNDS = 10;

export interface AddTenantStaffInput {
  tenantId: string;
  name: string;
  email: string;
  password: string;
  role: 'tenant_admin' | 'curriculum' | 'teacher';
}

export class AddTenantStaffUseCase {
  constructor(
    private userRepository: UserRepository,
    private entitlementService: EntitlementService
  ) {}

  async execute(input: AddTenantStaffInput): Promise<UserWithPasswordHash> {
    const existingUser = await this.userRepository.findByEmail(input.email);
    if (existingUser) {
      throw new AppError(`Email '${input.email}' sudah terdaftar`, 409);
    }

    const currentStaffCount = await this.userRepository.countStaffByTenant(input.tenantId);

    await this.entitlementService.assertWithinQuota(
      input.tenantId,
      QUOTA_FEATURE_CODES.MAX_ADMIN_ROLES,
      currentStaffCount + 1,
      'akun internal tenant (MAX_ADMIN_ROLES)'
    );

    const passwordHash = await bcrypt.hash(input.password, SALT_ROUNDS);

    return this.userRepository.create({
      tenantId: input.tenantId,
      name: input.name,
      email: input.email,
      passwordHash,
      role: input.role,
    });
  }
}
