import type { Request, Response } from 'express';
import asyncHandler from 'express-async-handler';
import { CreateIndividualEnrollmentUseCase } from '@/application/use-cases/CreateIndividualEnrollmentUseCase';
import { ListIndividualEnrollmentsUseCase } from '@/application/use-cases/ListIndividualEnrollmentsUseCase';
import { EnrollmentRepository } from '@/infrastructure/repositories/EnrollmentRepository';
import { UserRepository } from '@/infrastructure/repositories/UserRepository';
import { CourseRepository } from '@/infrastructure/repositories/CourseRepository';
import { EntitlementService } from '@/application/services/EntitlementService';
import { EntitlementRepository } from '@/infrastructure/repositories/EntitlementRepository';
import { GetEnrollmentRecordUseCase } from '@/application/use-cases/GetEnrollmentRecordUseCase';
import { UpdateEnrollmentUseCase } from '@/application/use-cases/UpdateEnrollmentUseCase';
import { courseContentProvider } from '@/infrastructure/strapi';
import {
  createIndividualEnrollmentSchema,
  listEnrollmentsQuerySchema,
  transferMentorSchema,
  updateEnrollmentDatesSchema,
  updateEnrollmentStatusSchema,
} from '@/presentation/dtos/EnrollmentDTO';

const updater = () =>
  new UpdateEnrollmentUseCase(new EnrollmentRepository(), new UserRepository(), new EntitlementService(new EntitlementRepository()));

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

  static get = asyncHandler(async (req: Request, res: Response) => {
    const tenantId = req.params.tenantId as string;
    const enrollmentId = req.params.enrollmentId as string;

    const useCase = new GetEnrollmentRecordUseCase(new EnrollmentRepository(), courseContentProvider);
    const detail = await useCase.execute(tenantId, enrollmentId);

    res.status(200).json({ success: true, data: detail });
  });

  static updateDates = asyncHandler(async (req: Request, res: Response) => {
    const data = updateEnrollmentDatesSchema.parse(req.body);
    const record = await updater().updateDates(req.params.tenantId as string, req.params.enrollmentId as string, data);

    res.status(200).json({ success: true, message: 'Tanggal enrollment berhasil diperbarui', data: record });
  });

  static transferMentor = asyncHandler(async (req: Request, res: Response) => {
    const { mentorId } = transferMentorSchema.parse(req.body);
    const record = await updater().transferMentor(req.params.tenantId as string, req.params.enrollmentId as string, mentorId);

    res.status(200).json({ success: true, message: 'Mentor berhasil dipindahkan', data: record });
  });

  static updateStatus = asyncHandler(async (req: Request, res: Response) => {
    const { status } = updateEnrollmentStatusSchema.parse(req.body);
    const record = await updater().updateStatus(req.params.tenantId as string, req.params.enrollmentId as string, status);

    res.status(200).json({ success: true, message: `Status enrollment diubah menjadi ${status}`, data: record });
  });
}
