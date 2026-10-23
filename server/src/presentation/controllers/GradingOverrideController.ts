import type { Request, Response } from 'express';
import asyncHandler from 'express-async-handler';
import { z } from 'zod';
import { GradingOverrideUseCase } from '@/application/use-cases/GradingOverrideUseCase';
import { GRADING_PRESETS } from '@/domain/grading';
import { ClassRepository } from '@/infrastructure/repositories/ClassRepository';
import { EnrollmentRepository } from '@/infrastructure/repositories/EnrollmentRepository';
import { GradingOverrideRepository } from '@/infrastructure/repositories/GradingOverrideRepository';
import { curriculumStore } from '@/presentation/composition';

const bodySchema = z.object({
  gradingStyle: z
    .enum(GRADING_PRESETS, { message: `gradingStyle harus salah satu dari: ${GRADING_PRESETS.join(', ')} (atau null untuk kembali ke default course)` })
    .nullable(),
});
const idSchema = z.string().uuid('ID harus berupa UUID yang valid');

const useCase = () => new GradingOverrideUseCase(new ClassRepository(), new EnrollmentRepository(), curriculumStore, new GradingOverrideRepository());

export class GradingOverrideController {
  static setForClass = asyncHandler(async (req: Request, res: Response) => {
    const { gradingStyle } = bodySchema.parse(req.body);
    const data = await useCase().setForClass(req.params.tenantId as string, idSchema.parse(req.params.classId), gradingStyle);
    res.status(200).json({ success: true, message: 'Gaya penilaian kelas diperbarui', data });
  });

  static setForEnrollment = asyncHandler(async (req: Request, res: Response) => {
    const { gradingStyle } = bodySchema.parse(req.body);
    const data = await useCase().setForEnrollment(req.params.tenantId as string, idSchema.parse(req.params.enrollmentId), gradingStyle);
    res.status(200).json({ success: true, message: 'Gaya penilaian enrollment diperbarui', data });
  });
}
