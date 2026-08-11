import type { Request, Response } from 'express';
import asyncHandler from 'express-async-handler';
import { AuthenticateUserUseCase } from '@/application/use-cases/AuthenticateUserUseCase';
import { UserRepository } from '@/infrastructure/repositories/UserRepository';
import { TenantRepository } from '@/infrastructure/repositories/TenantRepository';
import { loginSchema } from '@/presentation/dtos/AuthDTO';

export class AuthController {
  static login = asyncHandler(async (req: Request, res: Response) => {
    const validatedData = loginSchema.parse(req.body);

    const useCase = new AuthenticateUserUseCase(new UserRepository(), new TenantRepository());
    const result = await useCase.execute(validatedData);

    res.status(200).json({
      success: true,
      message: 'Login berhasil',
      data: result,
    });
  });
}
