import type { Request, Response } from 'express';
import asyncHandler from 'express-async-handler';
import { CreateTenantWithAdminUseCase } from '@/application/use-cases/CreateTenantWithAdminUseCase';
import { CheckTenantSlugUseCase } from '@/application/use-cases/CheckTenantSlugUseCase';
import { GetTenantProfileUseCase } from '@/application/use-cases/GetTenantProfileUseCase';
import { GetTenantDetailUseCase } from '@/application/use-cases/GetTenantDetailUseCase';
import { GetTenantDashboardUseCase } from '@/application/use-cases/GetTenantDashboardUseCase';
import { ClassRepository } from '@/infrastructure/repositories/ClassRepository';
import { UpdateTenantStatusUseCase } from '@/application/use-cases/UpdateTenantStatusUseCase';
import { ListTenantsUseCase } from '@/application/use-cases/ListTenantsUseCase';
import { UpdateTenantUseCase } from '@/application/use-cases/UpdateTenantUseCase';
import { AddTenantStaffUseCase } from '@/application/use-cases/AddTenantStaffUseCase';
import { ReserveTenantStorageUseCase } from '@/application/use-cases/ReserveTenantStorageUseCase';
import { TenantRepository } from '@/infrastructure/repositories/TenantRepository';
import { UserRepository } from '@/infrastructure/repositories/UserRepository';
import { EntitlementRepository } from '@/infrastructure/repositories/EntitlementRepository';
import { CourseRepository } from '@/infrastructure/repositories/CourseRepository';
import { EnrollmentRepository } from '@/infrastructure/repositories/EnrollmentRepository';
import { EntitlementService } from '@/application/services/EntitlementService';
import { tenantStatusCache } from '@/infrastructure/redis/authCache';
import {
  createTenantWithAdminSchema,
  checkTenantSlugSchema,
  updateTenantStatusSchema,
  listTenantsQuerySchema,
  updateTenantSchema,
  addTenantStaffSchema,
  reserveTenantStorageSchema,
} from '@/presentation/dtos/TenantDTO';

export class TenantController {
  static create = asyncHandler(async (req: Request, res: Response) => {
    const validatedData = createTenantWithAdminSchema.parse(req.body);

    const useCase = new CreateTenantWithAdminUseCase(new TenantRepository(), new UserRepository(), new EntitlementRepository());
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

  static getDetail = asyncHandler(async (req: Request, res: Response) => {
    const tenantId = req.params.tenantId as string;

    const entitlementRepository = new EntitlementRepository();
    const useCase = new GetTenantDetailUseCase({
      tenantRepository: new TenantRepository(),
      userRepository: new UserRepository(),
      entitlementRepository,
      entitlementService: new EntitlementService(entitlementRepository),
      courseRepository: new CourseRepository(),
      enrollmentRepository: new EnrollmentRepository(),
    });
    const detail = await useCase.execute(tenantId);

    res.status(200).json({ success: true, data: detail });
  });

  static getDashboard = asyncHandler(async (req: Request, res: Response) => {
    const tenantId = req.params.tenantId as string;

    const useCase = new GetTenantDashboardUseCase(
      new EnrollmentRepository(),
      new ClassRepository(),
      new UserRepository(),
      new CourseRepository()
    );
    const dashboard = await useCase.execute(tenantId);

    res.status(200).json({ success: true, data: dashboard });
  });

  static updateStatus = asyncHandler(async (req: Request, res: Response) => {
    const tenantId = req.params.tenantId as string;
    const { status } = updateTenantStatusSchema.parse(req.body);

    const useCase = new UpdateTenantStatusUseCase(new TenantRepository(), tenantStatusCache);
    const tenant = await useCase.execute(tenantId, status);

    res.status(200).json({
      success: true,
      message: `Status tenant berhasil diubah menjadi ${status}`,
      data: tenant,
    });
  });

  static list = asyncHandler(async (req: Request, res: Response) => {
    const query = listTenantsQuerySchema.parse(req.query);

    const useCase = new ListTenantsUseCase(new TenantRepository());
    const result = await useCase.execute(query);

    res.status(200).json({ success: true, data: result });
  });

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

  static addStaff = asyncHandler(async (req: Request, res: Response) => {
    const tenantId = req.params.tenantId as string;
    const data = addTenantStaffSchema.parse(req.body);

    const useCase = new AddTenantStaffUseCase(new UserRepository(), new EntitlementService(new EntitlementRepository()));
    const staff = await useCase.execute({ tenantId, ...data });

    res.status(201).json({
      success: true,
      message: 'Akun staff tenant berhasil dibuat',
      data: {
        id: staff.id,
        name: staff.name,
        email: staff.email,
        role: staff.role,
      },
    });
  });

  static reserveStorage = asyncHandler(async (req: Request, res: Response) => {
    const tenantId = req.params.tenantId as string;
    const { additionalMb } = reserveTenantStorageSchema.parse(req.body);

    const useCase = new ReserveTenantStorageUseCase(new TenantRepository(), new EntitlementService(new EntitlementRepository()));
    const tenant = await useCase.execute({ tenantId, additionalMb });

    res.status(200).json({
      success: true,
      message: 'Storage usage berhasil diupdate',
      data: { storageUsedMb: tenant.storageUsedMb },
    });
  });
}
