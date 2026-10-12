import { AppError } from '@/domain/errors';
import type { AuthUser } from '@/types/auth';

interface ProfileUserReader {
  findById(id: string): Promise<{ id: string; name: string; email: string; role: AuthUser['role']; tenantId: string | null } | null>;
}

interface ProfileTenantReader {
  findById(id: string): Promise<{ slug: string } | null>;
}

export async function loadAuthUser(
  userRepository: ProfileUserReader,
  tenantRepository: ProfileTenantReader,
  userId: string
): Promise<AuthUser> {
  const user = await userRepository.findById(userId);
  if (!user) {
    throw new AppError('Akun tidak ditemukan', 404);
  }

  const tenant = user.tenantId ? await tenantRepository.findById(user.tenantId) : null;

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    tenantId: user.tenantId,
    tenantSlug: tenant?.slug ?? null,
  };
}

export class GetProfileUseCase {
  constructor(
    private userRepository: ProfileUserReader,
    private tenantRepository: ProfileTenantReader
  ) {}

  async execute(userId: string): Promise<AuthUser> {
    return loadAuthUser(this.userRepository, this.tenantRepository, userId);
  }
}
