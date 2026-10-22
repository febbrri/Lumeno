import { AppError } from '@/domain/errors';
import { loadAuthUser } from '@/application/use-cases/GetProfileUseCase';
import type { AuthUser } from '@/types/auth';

interface ProfileUserWriter {
  findById(id: string): Promise<{ id: string; name: string; email: string; role: AuthUser['role']; tenantId: string | null } | null>;
  updateName(id: string, name: string): Promise<void>;
}

interface ProfileTenantReader {
  findById(id: string): Promise<{ slug: string } | null>;
}

export type TokenSigner = (user: AuthUser) => string;

export interface UpdateProfileResult {
  user: AuthUser;
  token: string;
}

export class UpdateProfileUseCase {
  constructor(
    private userRepository: ProfileUserWriter,
    private tenantRepository: ProfileTenantReader,
    private signToken: TokenSigner
  ) {}

  async execute(userId: string, input: { name: string }): Promise<UpdateProfileResult> {
    const existing = await this.userRepository.findById(userId);
    if (!existing) {
      throw new AppError('Akun tidak ditemukan', 404);
    }

    await this.userRepository.updateName(userId, input.name);

    const user = await loadAuthUser(this.userRepository, this.tenantRepository, userId);
    return { user, token: this.signToken(user) };
  }
}
