import type { Request, Response } from 'express';
import asyncHandler from 'express-async-handler';
import { CreateEnrollmentUseCase } from '@/application/use-cases/CreateEnrollmentUseCase';
import { EnrollmentRepository } from '@/infrastructure/repositories/EnrollmentRepository';
import { EntitlementService } from '@/application/services/EntitlementService';
import { EntitlementRepository } from '@/infrastructure/repositories/EntitlementRepository';
import { createEnrollmentSchema } from '@/presentation/dtos/EnrollmentDTO';

export class EnrollmentController {
  static create = asyncHandler(async (req: Request, res: Response) => {
    const data = createEnrollmentSchema.parse(req.body);

    const useCase = new CreateEnrollmentUseCase(
      new EnrollmentRepository(),
      new EntitlementService(new EntitlementRepository())
    );
    const enrollment = await useCase.execute(data);

    res.status(201).json({
      success: true,
      message: 'Enrollment berhasil dibuat',
      data: enrollment,
    });
  });
}
