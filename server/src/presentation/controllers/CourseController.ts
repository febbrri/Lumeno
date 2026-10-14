import type { Request, Response } from 'express';
import asyncHandler from 'express-async-handler';
import { CreateCourseUseCase } from '@/application/use-cases/CreateCourseUseCase';
import { CourseRepository } from '@/infrastructure/repositories/CourseRepository';
import { EntitlementService } from '@/application/services/EntitlementService';
import { EntitlementRepository } from '@/infrastructure/repositories/EntitlementRepository';
import { ListTenantCoursesUseCase } from '@/application/use-cases/ListTenantCoursesUseCase';
import { createCourseSchema, listCoursesQuerySchema } from '@/presentation/dtos/CourseDTO';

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
}
