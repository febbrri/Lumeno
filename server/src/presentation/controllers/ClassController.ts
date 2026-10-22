import type { Request, Response } from 'express';
import asyncHandler from 'express-async-handler';
import { CreateClassUseCase } from '@/application/use-cases/CreateClassUseCase';
import { ListClassesUseCase } from '@/application/use-cases/ListClassesUseCase';
import { GetClassUseCase } from '@/application/use-cases/GetClassUseCase';
import { UpdateClassUseCase } from '@/application/use-cases/UpdateClassUseCase';
import { ClassMentorsUseCase } from '@/application/use-cases/ClassMentorsUseCase';
import { ClassStudentsUseCase } from '@/application/use-cases/ClassStudentsUseCase';
import { ClassMilestonesUseCase } from '@/application/use-cases/ClassMilestonesUseCase';
import { ClassRepository } from '@/infrastructure/repositories/ClassRepository';
import { ClassMilestoneRepository } from '@/infrastructure/repositories/ClassMilestoneRepository';
import { CourseRepository } from '@/infrastructure/repositories/CourseRepository';
import { EnrollmentRepository } from '@/infrastructure/repositories/EnrollmentRepository';
import { UserRepository } from '@/infrastructure/repositories/UserRepository';
import { EntitlementRepository } from '@/infrastructure/repositories/EntitlementRepository';
import { EntitlementService } from '@/application/services/EntitlementService';
import { courseContentProvider } from '@/infrastructure/strapi';
import {
  addClassMentorSchema,
  bulkStudentsSchema,
  createClassSchema,
  createMilestoneSchema,
  listClassesQuerySchema,
  listClassStudentsQuerySchema,
  reorderMilestonesSchema,
  updateClassSchema,
  updateMilestoneSchema,
} from '@/presentation/dtos/ClassDTO';

const studentsUseCase = () =>
  new ClassStudentsUseCase(
    new ClassRepository(),
    new CourseRepository(),
    new EnrollmentRepository(),
    new UserRepository(),
    new EntitlementService(new EntitlementRepository()),
    courseContentProvider
  );

const mentorsUseCase = () => new ClassMentorsUseCase(new ClassRepository(), new UserRepository());

const milestonesUseCase = () => new ClassMilestonesUseCase(new ClassRepository(), new ClassMilestoneRepository());

export class ClassController {
  static list = asyncHandler(async (req: Request, res: Response) => {
    const tenantId = req.params.tenantId as string;
    const query = listClassesQuerySchema.parse(req.query);

    const result = await new ListClassesUseCase(new ClassRepository()).execute({ tenantId, ...query });

    res.status(200).json({ success: true, data: result });
  });

  static create = asyncHandler(async (req: Request, res: Response) => {
    const tenantId = req.params.tenantId as string;
    const data = createClassSchema.parse(req.body);

    const created = await new CreateClassUseCase(new ClassRepository(), new CourseRepository(), new UserRepository()).execute({
      tenantId,
      ...data,
    });

    res.status(201).json({ success: true, message: 'Kelas berhasil dibuat', data: created });
  });

  static get = asyncHandler(async (req: Request, res: Response) => {
    const tenantId = req.params.tenantId as string;
    const classId = req.params.classId as string;

    const overview = await new GetClassUseCase(
      new ClassRepository(),
      new CourseRepository(),
      new EnrollmentRepository(),
      new ClassMilestoneRepository()
    ).execute(tenantId, classId);

    res.status(200).json({ success: true, data: overview });
  });

  static update = asyncHandler(async (req: Request, res: Response) => {
    const tenantId = req.params.tenantId as string;
    const classId = req.params.classId as string;
    const data = updateClassSchema.parse(req.body);

    const updated = await new UpdateClassUseCase(new ClassRepository(), new EnrollmentRepository()).execute({
      tenantId,
      classId,
      ...data,
    });

    res.status(200).json({ success: true, message: 'Pengaturan kelas berhasil diperbarui', data: updated });
  });

  static listMentors = asyncHandler(async (req: Request, res: Response) => {
    const mentors = await mentorsUseCase().list(req.params.tenantId as string, req.params.classId as string);
    res.status(200).json({ success: true, data: mentors });
  });

  static addMentor = asyncHandler(async (req: Request, res: Response) => {
    const { mentorId } = addClassMentorSchema.parse(req.body);
    const mentors = await mentorsUseCase().add(req.params.tenantId as string, req.params.classId as string, mentorId);
    res.status(201).json({ success: true, message: 'Mentor berhasil ditambahkan ke kelas', data: mentors });
  });

  static removeMentor = asyncHandler(async (req: Request, res: Response) => {
    const mentors = await mentorsUseCase().remove(
      req.params.tenantId as string,
      req.params.classId as string,
      req.params.mentorId as string
    );
    res.status(200).json({ success: true, message: 'Mentor berhasil dikeluarkan dari kelas', data: mentors });
  });

  static listStudents = asyncHandler(async (req: Request, res: Response) => {
    const query = listClassStudentsQuerySchema.parse(req.query);
    const result = await studentsUseCase().list({
      tenantId: req.params.tenantId as string,
      classId: req.params.classId as string,
      ...query,
    });
    res.status(200).json({ success: true, data: result });
  });

  static bulkEnroll = asyncHandler(async (req: Request, res: Response) => {
    const { studentIds } = bulkStudentsSchema.parse(req.body);
    const result = await studentsUseCase().bulkEnroll(req.params.tenantId as string, req.params.classId as string, studentIds);
    res.status(200).json({
      success: true,
      message: `${result.enrolled.length} murid didaftarkan, ${result.skipped.length} dilewati`,
      data: result,
    });
  });

  static bulkKick = asyncHandler(async (req: Request, res: Response) => {
    const { studentIds } = bulkStudentsSchema.parse(req.body);
    const result = await studentsUseCase().bulkKick(req.params.tenantId as string, req.params.classId as string, studentIds);
    res.status(200).json({
      success: true,
      message: `${result.kicked.length} murid dikeluarkan dari kelas`,
      data: result,
    });
  });

  static listMilestones = asyncHandler(async (req: Request, res: Response) => {
    const items = await milestonesUseCase().list(req.params.tenantId as string, req.params.classId as string);
    res.status(200).json({ success: true, data: items });
  });

  static createMilestone = asyncHandler(async (req: Request, res: Response) => {
    const data = createMilestoneSchema.parse(req.body);
    const created = await milestonesUseCase().create(req.params.tenantId as string, req.params.classId as string, data);
    res.status(201).json({ success: true, message: 'Milestone berhasil dibuat', data: created });
  });

  static updateMilestone = asyncHandler(async (req: Request, res: Response) => {
    const data = updateMilestoneSchema.parse(req.body);
    const updated = await milestonesUseCase().update(
      req.params.tenantId as string,
      req.params.classId as string,
      req.params.milestoneId as string,
      data
    );
    res.status(200).json({ success: true, message: 'Milestone berhasil diperbarui', data: updated });
  });

  static removeMilestone = asyncHandler(async (req: Request, res: Response) => {
    const items = await milestonesUseCase().remove(
      req.params.tenantId as string,
      req.params.classId as string,
      req.params.milestoneId as string
    );
    res.status(200).json({ success: true, message: 'Milestone berhasil dihapus', data: items });
  });

  static reorderMilestones = asyncHandler(async (req: Request, res: Response) => {
    const { milestoneIds } = reorderMilestonesSchema.parse(req.body);
    const items = await milestonesUseCase().reorder(req.params.tenantId as string, req.params.classId as string, milestoneIds);
    res.status(200).json({ success: true, message: 'Urutan milestone berhasil diperbarui', data: items });
  });
}
