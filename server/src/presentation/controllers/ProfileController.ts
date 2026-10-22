import type { Request, Response } from 'express';
import asyncHandler from 'express-async-handler';
import { AppError } from '@/domain/errors';
import { GetProfileUseCase } from '@/application/use-cases/GetProfileUseCase';
import { UpdateProfileUseCase } from '@/application/use-cases/UpdateProfileUseCase';
import { ChangePasswordUseCase } from '@/application/use-cases/ChangePasswordUseCase';
import { UserRepository } from '@/infrastructure/repositories/UserRepository';
import { TenantRepository } from '@/infrastructure/repositories/TenantRepository';
import { sessionRevocation } from '@/infrastructure/redis/authCache';
import { signAuthToken } from '@/presentation/middleware/authMiddleware';
import { changePasswordSchema, updateProfileSchema } from '@/presentation/dtos/ProfileDTO';

function requireUserId(req: Request): string {
  const userId = req.user?.id;
  if (!userId) {
    throw new AppError('Akses ditolak: autentikasi diperlukan', 401);
  }
  return userId;
}

export class ProfileController {
  static get = asyncHandler(async (req: Request, res: Response) => {
    const userId = requireUserId(req);

    const useCase = new GetProfileUseCase(new UserRepository(), new TenantRepository());
    const user = await useCase.execute(userId);

    res.status(200).json({ success: true, data: { user } });
  });

  static update = asyncHandler(async (req: Request, res: Response) => {
    const userId = requireUserId(req);
    const data = updateProfileSchema.parse(req.body);

    const useCase = new UpdateProfileUseCase(new UserRepository(), new TenantRepository(), signAuthToken);
    const result = await useCase.execute(userId, data);

    res.status(200).json({ success: true, message: 'Profil berhasil diperbarui', data: result });
  });

  static changePassword = asyncHandler(async (req: Request, res: Response) => {
    const userId = requireUserId(req);
    const data = changePasswordSchema.parse(req.body);

    const useCase = new ChangePasswordUseCase(
      new UserRepository(),
      new TenantRepository(),
      sessionRevocation,
      signAuthToken
    );
    const result = await useCase.execute(userId, {
      currentPassword: data.currentPassword,
      newPassword: data.newPassword,
    });

    res.status(200).json({
      success: true,
      message: 'Password berhasil diperbarui. Sesi di perangkat lain sudah dikeluarkan.',
      data: result,
    });
  });
}
