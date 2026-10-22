import { AppError } from '@/domain/errors';
import { UserRepository } from '@/infrastructure/repositories/UserRepository';
import { findManagedUser, toListItem } from '@/application/use-cases/TenantUserAccess';
import type { SessionRevoker } from '@/application/use-cases/ResetPasswordUseCase';
import type { TenantUserListItem, UserStatus } from '@/domain/users';

export interface UpdateTenantUserStatusInput {
  tenantId: string;
  userId: string;
  actorId: string;
  status: UserStatus;
}

export class UpdateTenantUserStatusUseCase {
  constructor(
    private userRepository: UserRepository,
    private sessionRevoker: SessionRevoker
  ) {}

  async execute(input: UpdateTenantUserStatusInput): Promise<TenantUserListItem> {
    if (input.actorId === input.userId) {
      throw new AppError('Anda tidak bisa menonaktifkan akun Anda sendiri', 403);
    }

    const target = await findManagedUser(this.userRepository, input.tenantId, input.userId);

    if (target.status !== input.status) {
      await this.userRepository.updateStatus(target.id, input.status);
      if (input.status === 'inactive') {
        await this.sessionRevoker.revokeAll(target.id);
      }
    }

    const updated = await findManagedUser(this.userRepository, input.tenantId, input.userId);
    return toListItem(updated);
  }
}
