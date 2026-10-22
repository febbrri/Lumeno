import bcrypt from 'bcrypt';
import { AppError } from '@/domain/errors';
import { loadAuthUser } from '@/application/use-cases/GetProfileUseCase';
import type { TokenSigner } from '@/application/use-cases/UpdateProfileUseCase';
import type { SessionRevoker } from '@/application/use-cases/ResetPasswordUseCase';
import type { AuthUser } from '@/types/auth';

const SALT_ROUNDS = 10;

interface PasswordUserStore {
  findById(
    id: string
  ): Promise<{ id: string; name: string; email: string; role: AuthUser['role']; tenantId: string | null; passwordHash: string } | null>;
  updatePasswordHash(id: string, passwordHash: string): Promise<void>;
}

interface PasswordTenantReader {
  findById(id: string): Promise<{ slug: string } | null>;
}

export interface ChangePasswordInput {
  currentPassword: string;
  newPassword: string;
}

export interface ChangePasswordResult {
  token: string;
}

export class ChangePasswordUseCase {
  constructor(
    private userRepository: PasswordUserStore,
    private tenantRepository: PasswordTenantReader,
    private sessionRevoker: SessionRevoker,
    private signToken: TokenSigner
  ) {}

  async execute(userId: string, input: ChangePasswordInput): Promise<ChangePasswordResult> {
    const user = await this.userRepository.findById(userId);
    if (!user) {
      throw new AppError('Akun tidak ditemukan', 404);
    }

    const currentMatches = await bcrypt.compare(input.currentPassword, user.passwordHash);
    if (!currentMatches) {
      throw new AppError('Password saat ini salah', 400);
    }

    const sameAsCurrent = await bcrypt.compare(input.newPassword, user.passwordHash);
    if (sameAsCurrent) {
      throw new AppError('Password baru tidak boleh sama dengan password saat ini', 400);
    }

    const passwordHash = await bcrypt.hash(input.newPassword, SALT_ROUNDS);
    await this.userRepository.updatePasswordHash(userId, passwordHash);

    await this.sessionRevoker.revokeAll(userId);

    const authUser = await loadAuthUser(this.userRepository, this.tenantRepository, userId);
    return { token: this.signToken(authUser) };
  }
}
