import type { Request, Response } from 'express';
import asyncHandler from 'express-async-handler';
import { AuthenticateUserUseCase } from '@/application/use-cases/AuthenticateUserUseCase';
import { RequestPasswordResetUseCase } from '@/application/use-cases/RequestPasswordResetUseCase';
import { ResetPasswordUseCase } from '@/application/use-cases/ResetPasswordUseCase';
import { UserRepository } from '@/infrastructure/repositories/UserRepository';
import { TenantRepository } from '@/infrastructure/repositories/TenantRepository';
import { PasswordResetRepository } from '@/infrastructure/repositories/PasswordResetRepository';
import { queuedEmailService } from '@/infrastructure/queue/emailQueue';
import { loginSchema } from '@/presentation/dtos/AuthDTO';
import { forgotPasswordSchema, resetPasswordSchema, verifyOtpSchema } from '@/presentation/dtos/PasswordResetDTO';
import { setActivityActor } from '@/presentation/middleware/activityLogMiddleware';
import { sessionRevocation } from '@/infrastructure/redis/authCache';
import type { UserRole } from '@/domain/users';

export class AuthController {
  static login = asyncHandler(async (req: Request, res: Response) => {
    const validatedData = loginSchema.parse(req.body);

    const useCase = new AuthenticateUserUseCase(new UserRepository(), new TenantRepository());
    const result = await useCase.execute(validatedData);

    setActivityActor(res, {
      id: result.user.id,
      name: result.user.name,
      email: result.user.email,
      role: result.user.role as UserRole,
      tenantId: result.user.tenantId,
    });

    res.status(200).json({
      success: true,
      message: 'Login berhasil',
      data: result,
    });
  });

  static forgotPassword = asyncHandler(async (req: Request, res: Response) => {
    const { email } = forgotPasswordSchema.parse(req.body);

    const useCase = new RequestPasswordResetUseCase(
      new UserRepository(),
      new PasswordResetRepository(),
      queuedEmailService
    );
    await useCase.execute(email);

    res.status(200).json({
      success: true,
      message: 'Kalau email terdaftar, kode OTP sudah dikirim',
    });
  });

  static resetPassword = asyncHandler(async (req: Request, res: Response) => {
    const { email, otp, newPassword } = resetPasswordSchema.parse(req.body);

    const useCase = new ResetPasswordUseCase(new UserRepository(), new PasswordResetRepository(), sessionRevocation);
    await useCase.execute(email, otp, newPassword);

    res.status(200).json({
      success: true,
      message: 'Password berhasil diubah, silakan login dengan password baru',
    });
  });

  static verifyOtp = asyncHandler(async (req: Request, res: Response) => {
    const { email, otp } = verifyOtpSchema.parse(req.body);
    const useCase = new ResetPasswordUseCase(new UserRepository(), new PasswordResetRepository());
    await useCase.verifyOtp(email, otp);
    res.status(200).json({ success: true, message: 'Kode OTP valid' });
  });
}
