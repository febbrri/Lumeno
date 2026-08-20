import type { Request, Response } from 'express';
import asyncHandler from 'express-async-handler';
import { CreateTenantWithAdminUseCase } from '@/application/use-cases/CreateTenantWithAdminUseCase';
import { CheckTenantSlugUseCase } from '@/application/use-cases/CheckTenantSlugUseCase';
import { GetTenantProfileUseCase } from '@/application/use-cases/GetTenantProfileUseCase';
import { UpdateTenantStatusUseCase } from '@/application/use-cases/UpdateTenantStatusUseCase';
import { ListTenantsUseCase } from '@/application/use-cases/ListTenantsUseCase';
import { UpdateTenantUseCase } from '@/application/use-cases/UpdateTenantUseCase';
import { TenantRepository } from '@/infrastructure/repositories/TenantRepository';
import { UserRepository } from '@/infrastructure/repositories/UserRepository';
import {
  createTenantWithAdminSchema,
  checkTenantSlugSchema,
  updateTenantStatusSchema,
  listTenantsQuerySchema,
  updateTenantSchema,
} from '@/presentation/dtos/TenantDTO';

export class TenantController {
  static create = asyncHandler(async (req: Request, res: Response) => {
    const validatedData = createTenantWithAdminSchema.parse(req.body);

    const useCase = new CreateTenantWithAdminUseCase(new TenantRepository(), new UserRepository());
    const result = await useCase.execute(validatedData);

    res.status(201).json({
      success: true,
      message: 'Berhasil mendaftarkan tenant baru beserta admin perdananya',
      data: {
        tenant: result.tenant,
        admin: {
          id: result.admin.id,
          name: result.admin.name,
          email: result.admin.email,
          role: result.admin.role,
        },
      },
    });
  });

  static checkSlug = asyncHandler(async (req: Request, res: Response) => {
    const { slug } = checkTenantSlugSchema.parse(req.query);

    const useCase = new CheckTenantSlugUseCase(new TenantRepository());
    const result = await useCase.execute(slug);

    res.status(200).json({ success: true, data: result });
  });

  static getProfile = asyncHandler(async (req: Request, res: Response) => {
    const tenantId = req.params.tenantId as string;

    const useCase = new GetTenantProfileUseCase(new TenantRepository());
    const profile = await useCase.execute(tenantId);

    res.status(200).json({ success: true, data: profile });
  });

  static updateStatus = asyncHandler(async (req: Request, res: Response) => {
    const tenantId = req.params.tenantId as string;
    const { status } = updateTenantStatusSchema.parse(req.body);

    const useCase = new UpdateTenantStatusUseCase(new TenantRepository());
    const tenant = await useCase.execute(tenantId, status);

    res.status(200).json({
      success: true,
      message: `Status tenant berhasil diubah menjadi ${status}`,
      data: tenant,
    });
  });

  // Layar Tenant Management - GET /api/tenants (super_admin only)
  static list = asyncHandler(async (req: Request, res: Response) => {
    const query = listTenantsQuerySchema.parse(req.query);

    const useCase = new ListTenantsUseCase(new TenantRepository());
    const result = await useCase.execute(query);

    res.status(200).json({ success: true, data: result });
  });

  // Layar Tenant Management - aksi "Edit" - PATCH /api/tenants/:tenantId (super_admin only)
  static update = asyncHandler(async (req: Request, res: Response) => {
    const tenantId = req.params.tenantId as string;
    const validatedData = updateTenantSchema.parse(req.body);

    const useCase = new UpdateTenantUseCase(new TenantRepository());
    const tenant = await useCase.execute(tenantId, validatedData);

    res.status(200).json({
      success: true,
      message: 'Data tenant berhasil diperbarui',
      data: tenant,
    });
  });
}
