import type { Request, Response } from 'express';
import asyncHandler from 'express-async-handler';
import { CurriculumCourseUseCase } from '@/application/use-cases/CurriculumCourseUseCase';
import { SyllabusBuilderUseCase } from '@/application/use-cases/SyllabusBuilderUseCase';
import { GradingRulesUseCase } from '@/application/use-cases/GradingRulesUseCase';
import { actorFrom, courseContentProvider, curriculumStore, entitlementService, fileStorage } from '@/presentation/composition';
import {
  contentIdParam,
  createCurriculumCourseSchema,
  createLessonSchema,
  gradingRulesSchema,
  listCurriculumCoursesQuerySchema,
  moduleTitleSchema,
  reorderSyllabusSchema,
  updateCourseStatusSchema,
  updateCurriculumCourseSchema,
  updateLessonSchema,
} from '@/presentation/dtos/CurriculumDTO';

const courses = () => new CurriculumCourseUseCase(curriculumStore, courseContentProvider, entitlementService());
const syllabus = () => new SyllabusBuilderUseCase(curriculumStore, courseContentProvider, fileStorage);
const grading = () => new GradingRulesUseCase(curriculumStore, courseContentProvider);

const tenantOf = (req: Request) => req.params.tenantId as string;
const courseOf = (req: Request) => req.params.courseId as string;

export class CurriculumController {

  static list = asyncHandler(async (req: Request, res: Response) => {
    const query = listCurriculumCoursesQuerySchema.parse(req.query);
    const data = await courses().list({ tenantId: tenantOf(req), ...query }, actorFrom(req));
    res.status(200).json({ success: true, data });
  });

  static create = asyncHandler(async (req: Request, res: Response) => {
    const body = createCurriculumCourseSchema.parse(req.body);
    const data = await courses().create({ tenantId: tenantOf(req), ...body });
    res.status(201).json({ success: true, message: 'Course berhasil dibuat sebagai draft', data });
  });

  static get = asyncHandler(async (req: Request, res: Response) => {
    const data = await courses().get(tenantOf(req), courseOf(req), actorFrom(req));
    res.status(200).json({ success: true, data });
  });

  static update = asyncHandler(async (req: Request, res: Response) => {
    const body = updateCurriculumCourseSchema.parse(req.body);
    const data = await courses().updateInfo(tenantOf(req), courseOf(req), body);
    res.status(200).json({ success: true, message: 'Informasi course berhasil diperbarui', data });
  });

  static setStatus = asyncHandler(async (req: Request, res: Response) => {
    const { status } = updateCourseStatusSchema.parse(req.body);
    const data = await courses().setStatus(tenantOf(req), courseOf(req), status);
    res.status(200).json({ success: true, message: status === 'published' ? 'Course dipublikasikan' : 'Course dikembalikan ke draft', data });
  });

  static usage = asyncHandler(async (req: Request, res: Response) => {
    const data = await courses().usage(tenantOf(req), courseOf(req));
    res.status(200).json({ success: true, data });
  });

  static getSyllabus = asyncHandler(async (req: Request, res: Response) => {
    const data = await syllabus().getSyllabus(tenantOf(req), courseOf(req));
    res.status(200).json({ success: true, data });
  });

  static addModule = asyncHandler(async (req: Request, res: Response) => {
    const { title } = moduleTitleSchema.parse(req.body);
    const data = await syllabus().addModule(tenantOf(req), courseOf(req), title);
    res.status(201).json({ success: true, message: 'Bab berhasil ditambahkan', data });
  });

  static renameModule = asyncHandler(async (req: Request, res: Response) => {
    const { title } = moduleTitleSchema.parse(req.body);
    const moduleId = contentIdParam.parse(req.params.moduleId);
    const data = await syllabus().renameModule(tenantOf(req), courseOf(req), moduleId, title);
    res.status(200).json({ success: true, message: 'Judul bab diperbarui', data });
  });

  static removeModule = asyncHandler(async (req: Request, res: Response) => {
    const moduleId = contentIdParam.parse(req.params.moduleId);
    const data = await syllabus().removeModule(tenantOf(req), courseOf(req), moduleId);
    res.status(200).json({ success: true, message: 'Bab berhasil dihapus', data });
  });

  static addLesson = asyncHandler(async (req: Request, res: Response) => {
    const moduleId = contentIdParam.parse(req.params.moduleId);
    const body = createLessonSchema.parse(req.body);
    const data = await syllabus().addLesson(tenantOf(req), courseOf(req), moduleId, body);
    res.status(201).json({ success: true, message: 'Lesson berhasil ditambahkan', data });
  });

  static getLesson = asyncHandler(async (req: Request, res: Response) => {
    const lessonId = contentIdParam.parse(req.params.lessonId);
    const data = await syllabus().getLesson(tenantOf(req), courseOf(req), lessonId);
    res.status(200).json({ success: true, data });
  });

  static updateLesson = asyncHandler(async (req: Request, res: Response) => {
    const lessonId = contentIdParam.parse(req.params.lessonId);
    const body = updateLessonSchema.parse(req.body);
    const data = await syllabus().updateLesson(tenantOf(req), courseOf(req), lessonId, body);
    res.status(200).json({ success: true, message: 'Lesson berhasil diperbarui', data });
  });

  static removeLesson = asyncHandler(async (req: Request, res: Response) => {
    const lessonId = contentIdParam.parse(req.params.lessonId);
    await syllabus().removeLesson(tenantOf(req), courseOf(req), lessonId);
    res.status(200).json({ success: true, message: 'Lesson berhasil dihapus' });
  });

  static reorder = asyncHandler(async (req: Request, res: Response) => {
    const body = reorderSyllabusSchema.parse(req.body);
    const data = await syllabus().reorder(tenantOf(req), courseOf(req), body);
    res.status(200).json({ success: true, message: 'Urutan silabus berhasil disimpan', data });
  });

  static getGradingRules = asyncHandler(async (req: Request, res: Response) => {
    const data = await grading().get(tenantOf(req), courseOf(req));
    res.status(200).json({ success: true, data });
  });

  static setGradingRules = asyncHandler(async (req: Request, res: Response) => {
    const body = gradingRulesSchema.parse(req.body);
    const data = await grading().set(tenantOf(req), courseOf(req), body);
    res.status(200).json({ success: true, message: 'Aturan penilaian berhasil disimpan', data });
  });
}
