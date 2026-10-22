import type { Request, Response } from 'express';
import asyncHandler from 'express-async-handler';
import { CreateCourseUseCase } from '@/application/use-cases/CreateCourseUseCase';
import { CourseRepository } from '@/infrastructure/repositories/CourseRepository';
import { EntitlementService } from '@/application/services/EntitlementService';
import { EntitlementRepository } from '@/infrastructure/repositories/EntitlementRepository';
import { ListTenantCoursesUseCase } from '@/application/use-cases/ListTenantCoursesUseCase';
import { GetCourseOverviewUseCase } from '@/application/use-cases/GetCourseOverviewUseCase';
import { ListCourseEnrollmentsUseCase } from '@/application/use-cases/ListCourseEnrollmentsUseCase';
import { ListCourseCatalogUseCase } from '@/application/use-cases/ListCourseCatalogUseCase';
import { RegisterCourseUseCase } from '@/application/use-cases/RegisterCourseUseCase';
import { ClassRepository } from '@/infrastructure/repositories/ClassRepository';
import { EnrollmentRepository } from '@/infrastructure/repositories/EnrollmentRepository';
import { courseContentProvider } from '@/infrastructure/strapi';
import {
  createCourseSchema,
  listCourseCatalogQuerySchema,
  listCourseEnrollmentsQuerySchema,
  listCoursesQuerySchema,
  registerCourseSchema,
} from '@/presentation/dtos/CourseDTO';

export class CourseController {
  static create = asyncHandler(async (req: Request, res: Response) => {
    const data = createCourseSchema.parse(req.body);

    const useCase = new CreateCourseUseCase(
      new CourseRepository(),
      new EntitlementService(new EntitlementRepository())
    );
    const course = await useCase.execute(data);

    res.status(201).json({
      success: true,
      message: 'Course berhasil didaftarkan',
      data: course,
    });
  });

  static listForTenant = asyncHandler(async (req: Request, res: Response) => {
    const tenantId = req.params.tenantId as string;
    const query = listCoursesQuerySchema.parse(req.query);

    const useCase = new ListTenantCoursesUseCase(new CourseRepository());
    const result = await useCase.execute({ tenantId, ...query });

    res.status(200).json({ success: true, data: result });
  });

  static catalog = asyncHandler(async (req: Request, res: Response) => {
    const tenantId = req.params.tenantId as string;
    const query = listCourseCatalogQuerySchema.parse(req.query);

    const useCase = new ListCourseCatalogUseCase(new CourseRepository(), courseContentProvider);
    const result = await useCase.execute({ tenantId, ...query });

    res.status(200).json({ success: true, data: result });
  });

  static register = asyncHandler(async (req: Request, res: Response) => {
    const tenantId = req.params.tenantId as string;
    const data = registerCourseSchema.parse(req.body);

    const useCase = new RegisterCourseUseCase(
      new CourseRepository(),
      new EntitlementService(new EntitlementRepository()),
      courseContentProvider
    );
    const course = await useCase.execute({ tenantId, ...data });

    res.status(201).json({ success: true, message: 'Course berhasil ditambahkan ke katalog tenant', data: course });
  });

  static overview = asyncHandler(async (req: Request, res: Response) => {
    const tenantId = req.params.tenantId as string;
    const courseId = req.params.courseId as string;

    const useCase = new GetCourseOverviewUseCase(
      new CourseRepository(),
      new EnrollmentRepository(),
      new ClassRepository(),
      courseContentProvider
    );
    const overview = await useCase.execute(tenantId, courseId);

    res.status(200).json({ success: true, data: overview });
  });

  static enrollments = asyncHandler(async (req: Request, res: Response) => {
    const tenantId = req.params.tenantId as string;
    const courseId = req.params.courseId as string;
    const query = listCourseEnrollmentsQuerySchema.parse(req.query);

    const useCase = new ListCourseEnrollmentsUseCase(new CourseRepository(), new EnrollmentRepository(), courseContentProvider);
    const result = await useCase.execute({ tenantId, courseId, ...query });

    res.status(200).json({ success: true, data: result });
  });
}
