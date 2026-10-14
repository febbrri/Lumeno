import { AppError } from '@/domain/errors';
import { UserRepository } from '@/infrastructure/repositories/UserRepository';
import { EnrollmentRepository } from '@/infrastructure/repositories/EnrollmentRepository';
import { findManagedUser, toListItem } from '@/application/use-cases/TenantUserAccess';
import { STAFF_LEVEL_ROLES } from '@/domain/users';
import type { SessionRevoker } from '@/application/use-cases/ResetPasswordUseCase';
import type { ManagedUserRole, TenantUserListItem } from '@/domain/users';

export interface UpdateTenantUserInput {
  tenantId: string;
  userId: string;
  actorId: string;
  name?: string | undefined;
  email?: string | undefined;
  role?: ManagedUserRole | undefined;
}

export class UpdateTenantUserUseCase {
  constructor(
    private userRepository: UserRepository,
    private enrollmentRepository: EnrollmentRepository,
    private sessionRevoker: SessionRevoker
  ) {}

  async execute(input: UpdateTenantUserInput): Promise<TenantUserListItem> {
    const target = await findManagedUser(this.userRepository, input.tenantId, input.userId);

    const emailChanged = input.email !== undefined && input.email.toLowerCase() !== target.email.toLowerCase();
    const roleChanged = input.role !== undefined && input.role !== target.role;

    if (emailChanged) {
      const owner = await this.userRepository.findByEmail(input.email as string);
      if (owner && owner.id !== target.id) {
        throw new AppError(`Email '${input.email}' sudah terdaftar`, 409);
      }
    }

    if (roleChanged) {
      await this.assertRoleChangeAllowed(input, target.role);
    }

    await this.userRepository.updateProfile(target.id, {
      name: input.name,
      email: emailChanged ? input.email : undefined,
      role: roleChanged ? input.role : undefined,
    });

    if (emailChanged || roleChanged) {
      await this.sessionRevoker.revokeAll(target.id);
    }

    const updated = await findManagedUser(this.userRepository, input.tenantId, input.userId);
    return toListItem(updated);
  }

  private async assertRoleChangeAllowed(input: UpdateTenantUserInput, currentRole: ManagedUserRole): Promise<void> {
    if (input.actorId === input.userId) {
      throw new AppError('Anda tidak bisa mengubah role akun Anda sendiri', 403);
    }

    const newRole = input.role as ManagedUserRole;
    if (!STAFF_LEVEL_ROLES.includes(currentRole) || !STAFF_LEVEL_ROLES.includes(newRole)) {
      throw new AppError('Role siswa tidak bisa diubah, dan akun lain tidak bisa dijadikan siswa', 400);
    }

    if (currentRole === 'teacher') {
      const activeMentoring = await this.enrollmentRepository.countByMentor(input.tenantId, input.userId, 'active');
      if (activeMentoring > 0) {
        throw new AppError(
          `Mentor ini masih membimbing ${activeMentoring} enrollment aktif. Pindahkan dulu sebelum mengubah role`,
          409
        );
      }
    }
  }
}
