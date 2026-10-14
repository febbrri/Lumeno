import type { Request, Response } from 'express';
import asyncHandler from 'express-async-handler';
import { AppError } from '@/domain/errors';
import { ListTenantUsersUseCase } from '@/application/use-cases/ListTenantUsersUseCase';
import { CreateTenantUserUseCase } from '@/application/use-cases/CreateTenantUserUseCase';
import { GetTenantUserUseCase } from '@/application/use-cases/GetTenantUserUseCase';
import { UpdateTenantUserUseCase } from '@/application/use-cases/UpdateTenantUserUseCase';
import { ResetTenantUserPasswordUseCase } from '@/application/use-cases/ResetTenantUserPasswordUseCase';
import { UpdateTenantUserStatusUseCase } from '@/application/use-cases/UpdateTenantUserStatusUseCase';
import { UserRepository } from '@/infrastructure/repositories/UserRepository';
import { TenantRepository } from '@/infrastructure/repositories/TenantRepository';
import { EnrollmentRepository } from '@/infrastructure/repositories/EnrollmentRepository';
import { ClassRepository } from '@/infrastructure/repositories/ClassRepository';
import { ActivityLogRepository } from '@/infrastructure/repositories/ActivityLogRepository';
import { EntitlementRepository } from '@/infrastructure/repositories/EntitlementRepository';
import { EntitlementService } from '@/application/services/EntitlementService';
import { sessionRevocation } from '@/infrastructure/redis/authCache';
import {
  createTenantUserSchema,
  listTenantUsersQuerySchema,
  resetTenantUserPasswordSchema,
  updateTenantUserSchema,
  updateTenantUserStatusSchema,
} from '@/presentation/dtos/TenantUserDTO';

function actorId(req: Request): string {
  const id = req.user?.id;
  if (!id) {
    throw new AppError('Akses ditolak: autentikasi diperlukan', 401);
  }
  return id;
}

export class TenantUserController {
  static list = asyncHandler(async (req: Request, res: Response) => {
    const tenantId = req.params.tenantId as string;
    const query = listTenantUsersQuerySchema.parse(req.query);

    const useCase = new ListTenantUsersUseCase(new UserRepository());
    const result = await useCase.execute({ tenantId, ...query });

    res.status(200).json({ success: true, data: result });
  });

  static create = asyncHandler(async (req: Request, res: Response) => {
    const tenantId = req.params.tenantId as string;
    const data = createTenantUserSchema.parse(req.body);

    const useCase = new CreateTenantUserUseCase(
      new TenantRepository(),
      new UserRepository(),
      new EntitlementService(new EntitlementRepository())
    );
    const user = await useCase.execute({ tenantId, ...data });

    res.status(201).json({ success: true, message: 'Pengguna berhasil dibuat', data: user });
  });

  static get = asyncHandler(async (req: Request, res: Response) => {
    const tenantId = req.params.tenantId as string;
    const userId = req.params.userId as string;

    const useCase = new GetTenantUserUseCase(
      new UserRepository(),
      new EnrollmentRepository(),
      new ClassRepository(),
      new ActivityLogRepository()
    );
    const detail = await useCase.execute(tenantId, userId);

    res.status(200).json({ success: true, data: detail });
  });

  static update = asyncHandler(async (req: Request, res: Response) => {
    const tenantId = req.params.tenantId as string;
    const userId = req.params.userId as string;
    const data = updateTenantUserSchema.parse(req.body);

    const useCase = new UpdateTenantUserUseCase(new UserRepository(), new EnrollmentRepository(), sessionRevocation);
    const user = await useCase.execute({ tenantId, userId, actorId: actorId(req), ...data });

    res.status(200).json({ success: true, message: 'Data pengguna berhasil diperbarui', data: user });
  });

  static resetPassword = asyncHandler(async (req: Request, res: Response) => {
    const tenantId = req.params.tenantId as string;
    const userId = req.params.userId as string;
    const { newPassword } = resetTenantUserPasswordSchema.parse(req.body);

    const useCase = new ResetTenantUserPasswordUseCase(new UserRepository(), sessionRevocation);
    await useCase.execute({ tenantId, userId, actorId: actorId(req), newPassword });

    res.status(200).json({
      success: true,
      message: 'Password pengguna berhasil direset. Semua sesi pengguna tersebut sudah dikeluarkan.',
    });
  });

  static updateStatus = asyncHandler(async (req: Request, res: Response) => {
    const tenantId = req.params.tenantId as string;
    const userId = req.params.userId as string;
    const { status } = updateTenantUserStatusSchema.parse(req.body);

    const useCase = new UpdateTenantUserStatusUseCase(new UserRepository(), sessionRevocation);
    const user = await useCase.execute({ tenantId, userId, actorId: actorId(req), status });

    res.status(200).json({
      success: true,
      message: status === 'inactive' ? 'Akun pengguna berhasil dinonaktifkan' : 'Akun pengguna berhasil diaktifkan kembali',
      data: user,
    });
  });
}
