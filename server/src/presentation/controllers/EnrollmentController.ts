import type { Request, Response } from 'express';
import asyncHandler from 'express-async-handler';
import { CreateIndividualEnrollmentUseCase } from '@/application/use-cases/CreateIndividualEnrollmentUseCase';
import { ListIndividualEnrollmentsUseCase } from '@/application/use-cases/ListIndividualEnrollmentsUseCase';
import { EnrollmentRepository } from '@/infrastructure/repositories/EnrollmentRepository';
import { UserRepository } from '@/infrastructure/repositories/UserRepository';
import { CourseRepository } from '@/infrastructure/repositories/CourseRepository';
import { EntitlementService } from '@/application/services/EntitlementService';
import { EntitlementRepository } from '@/infrastructure/repositories/EntitlementRepository';
import { createIndividualEnrollmentSchema, listEnrollmentsQuerySchema } from '@/presentation/dtos/EnrollmentDTO';

export class EnrollmentController {
  static create = asyncHandler(async (req: Request, res: Response) => {
    const tenantId = req.params.tenantId as string;
    const data = createIndividualEnrollmentSchema.parse(req.body);

    const useCase = new CreateIndividualEnrollmentUseCase(
      new UserRepository(),
      new CourseRepository(),
      new EnrollmentRepository(),
      new EntitlementService(new EntitlementRepository())
    );
    const enrollment = await useCase.execute({ tenantId, ...data });

    res.status(201).json({
      success: true,
      message: 'Enrollment berhasil dibuat',
      data: enrollment,
    });
  });

  static list = asyncHandler(async (req: Request, res: Response) => {
    const tenantId = req.params.tenantId as string;
    const query = listEnrollmentsQuerySchema.parse(req.query);

    const useCase = new ListIndividualEnrollmentsUseCase(new EnrollmentRepository());
    const result = await useCase.execute({ tenantId, ...query });

    res.status(200).json({ success: true, data: result });
  });
}
