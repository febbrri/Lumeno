import type { Request, Response } from 'express';
import asyncHandler from 'express-async-handler';
import {
  GradingCenterUseCase,
  SendStudentMessageUseCase,
  TeacherClassesUseCase,
  TeacherOverviewUseCase,
} from '@/application/use-cases/TeacherUseCases';
import { ReportBuilderUseCase } from '@/application/use-cases/ReportBuilderUseCase';
import { teacherScopeFor } from '@/application/services/LearningAccess';
import { actorFrom, contextStore, learningDeps, queuedEmailService, reportStore, submissionStore } from '@/presentation/composition';
import {
  attentionQuerySchema,
  gradeSubmissionSchema,
  queueFilterSchema,
  queueQuerySchema,
  reportInputSchema,
  sendMessageSchema,
  uuidParam,
} from '@/presentation/dtos/LearningDTO';

const tenantOf = (req: Request) => req.params.tenantId as string;
const classes = () => new TeacherClassesUseCase({ ...learningDeps, reports: reportStore });
const grading = () => new GradingCenterUseCase(learningDeps);
const reports = () => new ReportBuilderUseCase(learningDeps, reportStore);

export class TeacherController {
  static overview = asyncHandler(async (req: Request, res: Response) => {
    const { limit } = attentionQuerySchema.parse(req.query);
    const data = await new TeacherOverviewUseCase(contextStore, submissionStore).execute(tenantOf(req), teacherScopeFor(actorFrom(req)), new Date(), limit);
    res.status(200).json({ success: true, data });
  });

  static listClasses = asyncHandler(async (req: Request, res: Response) => {
    const data = await classes().listClasses(tenantOf(req), actorFrom(req));
    res.status(200).json({ success: true, data });
  });

  static getClass = asyncHandler(async (req: Request, res: Response) => {
    const data = await classes().getClass(tenantOf(req), uuidParam.parse(req.params.classId), actorFrom(req));
    res.status(200).json({ success: true, data });
  });

  static listIndividual = asyncHandler(async (req: Request, res: Response) => {
    const data = await classes().listIndividual(tenantOf(req), actorFrom(req));
    res.status(200).json({ success: true, data });
  });

  static studentDetail = asyncHandler(async (req: Request, res: Response) => {
    const data = await classes().studentDetail(tenantOf(req), uuidParam.parse(req.params.enrollmentId), actorFrom(req));
    res.status(200).json({ success: true, data });
  });

  static queue = asyncHandler(async (req: Request, res: Response) => {
    const query = queueQuerySchema.parse(req.query);
    const data = await grading().queue(tenantOf(req), actorFrom(req), {
      status: query.status,
      courseId: query.courseId,
      classId: query.classId,
      page: query.page ?? 1,
      limit: query.limit ?? 20,
    });
    res.status(200).json({ success: true, data });
  });

  static submissionDetail = asyncHandler(async (req: Request, res: Response) => {
    const filter = queueFilterSchema.parse(req.query);
    const data = await grading().detail(tenantOf(req), uuidParam.parse(req.params.submissionId), actorFrom(req), filter);
    res.status(200).json({ success: true, data });
  });

  static grade = asyncHandler(async (req: Request, res: Response) => {
    const body = gradeSubmissionSchema.parse(req.body);
    const filter = queueFilterSchema.parse(req.query);
    const data = await grading().grade(tenantOf(req), uuidParam.parse(req.params.submissionId), actorFrom(req), body, filter);
    res.status(200).json({ success: true, message: 'Nilai dan feedback tersimpan', data });
  });

  static reportPreview = asyncHandler(async (req: Request, res: Response) => {
    const data = await reports().preview(tenantOf(req), uuidParam.parse(req.params.enrollmentId), actorFrom(req));
    res.status(200).json({ success: true, data });
  });

  static saveReport = asyncHandler(async (req: Request, res: Response) => {
    const body = reportInputSchema.parse(req.body);
    const data = await reports().saveDraft(tenantOf(req), uuidParam.parse(req.params.enrollmentId), actorFrom(req), body);
    res.status(200).json({ success: true, message: 'Draft rapor tersimpan', data });
  });

  static publishReport = asyncHandler(async (req: Request, res: Response) => {
    const body = reportInputSchema.parse(req.body ?? {});
    const data = await reports().publish(tenantOf(req), uuidParam.parse(req.params.enrollmentId), actorFrom(req), body);
    res.status(200).json({ success: true, message: 'Rapor berhasil diterbitkan', data });
  });

  static sendMessage = asyncHandler(async (req: Request, res: Response) => {
    const body = sendMessageSchema.parse(req.body);
    const data = await new SendStudentMessageUseCase(contextStore, queuedEmailService).execute(
      tenantOf(req),
      uuidParam.parse(req.params.studentId),
      actorFrom(req),
      body
    );
    res.status(202).json({ success: true, message: 'Pesan sedang dikirim ke murid', data });
  });
}
