import bcrypt from 'bcrypt';
import { AppError } from '@/domain/errors';
import { UserRepository } from '@/infrastructure/repositories/UserRepository';
import { findManagedUser } from '@/application/use-cases/TenantUserAccess';
import type { SessionRevoker } from '@/application/use-cases/ResetPasswordUseCase';

const SALT_ROUNDS = 10;

export interface ResetTenantUserPasswordInput {
  tenantId: string;
  userId: string;
  actorId: string;
  newPassword: string;
}

export class ResetTenantUserPasswordUseCase {
  constructor(
    private userRepository: UserRepository,
    private sessionRevoker: SessionRevoker
  ) {}

  async execute(input: ResetTenantUserPasswordInput): Promise<void> {
    if (input.actorId === input.userId) {
      throw new AppError('Untuk mengganti password akun sendiri, gunakan menu Security & Profile', 400);
    }

    const target = await findManagedUser(this.userRepository, input.tenantId, input.userId);

    const passwordHash = await bcrypt.hash(input.newPassword, SALT_ROUNDS);
    await this.userRepository.updatePasswordHash(target.id, passwordHash);

    await this.sessionRevoker.revokeAll(target.id);
  }
}
