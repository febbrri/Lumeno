import bcrypt from 'bcrypt';
import { AppError } from '@/domain/errors';
import { UserRepository } from '@/infrastructure/repositories/UserRepository';
import { TenantRepository } from '@/infrastructure/repositories/TenantRepository';
import { signAuthToken } from '@/presentation/middleware/authMiddleware';

export interface AuthenticateUserInput {
  email: string;
  password: string;
}

export interface AuthenticateUserResult {
  token: string;
  user: {
    id: string;
    name: string;
    email: string;
    role: string;
    tenantId: string | null;
    tenantSlug: string | null;
  };
}

export class AuthenticateUserUseCase {
  constructor(
    private userRepository: UserRepository,
    private tenantRepository: TenantRepository
  ) {}

  async execute(data: AuthenticateUserInput): Promise<AuthenticateUserResult> {
    const user = await this.userRepository.findByEmail(data.email);
    if (!user) {
      throw new AppError('Email atau password salah', 401);
    }

    const isPasswordValid = await bcrypt.compare(data.password, user.passwordHash);
    if (!isPasswordValid) {
      throw new AppError('Email atau password salah', 401);
    }

    if (user.status === 'inactive') {
      throw new AppError('Akun Anda dinonaktifkan. Hubungi admin lembaga Anda', 403);
    }

    let tenantSlug: string | null = null;
    if (user.tenantId) {
      const tenant = await this.tenantRepository.findById(user.tenantId);
      if (tenant && tenant.status === 'SUSPENDED') {
        throw new AppError('Akses ditolak: lembaga Anda sedang dinonaktifkan (SUSPENDED)', 403);
      }
      tenantSlug = tenant?.slug ?? null;
    }

    const token = signAuthToken({
      id: user.id,
      name: user.name,
      email: user.email,
      tenantId: user.tenantId,
      tenantSlug,
      role: user.role,
    });

    return {
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        tenantId: user.tenantId,
        tenantSlug,
      },
    };
  }
}
