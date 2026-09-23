import type { Request, Response } from 'express';
import asyncHandler from 'express-async-handler';
import { CreateCourseUseCase } from '@/application/use-cases/CreateCourseUseCase';
import { CourseRepository } from '@/infrastructure/repositories/CourseRepository';
import { EntitlementService } from '@/application/services/EntitlementService';
import { EntitlementRepository } from '@/infrastructure/repositories/EntitlementRepository';
import { createCourseSchema } from '@/presentation/dtos/CourseDTO';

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
}
