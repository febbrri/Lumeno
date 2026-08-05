import type { Request, Response } from 'express';
import asyncHandler from 'express-async-handler';
import { CreateTenantUseCase } from '@/application/use-cases/CreateTenantUseCase';
import { TenantRepository } from '@/infrastructure/repositories/TenantRepository';
import { createTenantSchema } from '@/presentation/dtos/TenantDTO';

export class TenantController {
  static create = asyncHandler(async (req: Request, res: Response) => {

    const validatedData = createTenantSchema.parse(req.body);

    const repository = new TenantRepository();
    const useCase = new CreateTenantUseCase(repository);

    const newTenant = await useCase.execute({
      name: validatedData.name,
      slug: validatedData.slug
    });

    res.status(201).json({
      success: true,
      message: "Berhasil mendaftarkan tenant baru",
      data: newTenant
    });
  });
}