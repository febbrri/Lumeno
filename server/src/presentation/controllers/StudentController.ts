import type { Request, Response } from 'express';
import asyncHandler from 'express-async-handler';
import { StudentOverviewUseCase, LearningRoomUseCase } from '@/application/use-cases/StudentLearningUseCase';
import { AssessmentUseCase } from '@/application/use-cases/AssessmentUseCase';
import { StudentReportUseCase } from '@/application/use-cases/StudentReportUseCase';
import { actorFrom, fileStorage, learningDeps, reportStore } from '@/presentation/composition';
import { assignmentSubmitSchema, contentLessonParam, quizSubmitSchema, uuidParam } from '@/presentation/dtos/LearningDTO';

const tenantOf = (req: Request) => req.params.tenantId as string;
const enrollmentOf = (req: Request) => uuidParam.parse(req.params.enrollmentId);
const lessonOf = (req: Request) => contentLessonParam.parse(req.params.lessonId);

export class StudentController {
  static overview = asyncHandler(async (req: Request, res: Response) => {
    const data = await new StudentOverviewUseCase(learningDeps).execute(tenantOf(req), actorFrom(req).id);
    res.status(200).json({ success: true, data });
  });

  static room = asyncHandler(async (req: Request, res: Response) => {
    const data = await new LearningRoomUseCase(learningDeps).outline(tenantOf(req), enrollmentOf(req), actorFrom(req));
    res.status(200).json({ success: true, data });
  });

  static lesson = asyncHandler(async (req: Request, res: Response) => {
    const data = await new LearningRoomUseCase(learningDeps).lesson(tenantOf(req), enrollmentOf(req), lessonOf(req), actorFrom(req));
    res.status(200).json({ success: true, data });
  });

  static complete = asyncHandler(async (req: Request, res: Response) => {
    const data = await new LearningRoomUseCase(learningDeps).complete(tenantOf(req), enrollmentOf(req), lessonOf(req), actorFrom(req));
    res.status(200).json({ success: true, message: 'Lesson ditandai selesai', data });
  });

  static submitQuiz = asyncHandler(async (req: Request, res: Response) => {
    const { answers } = quizSubmitSchema.parse(req.body);
    const data = await new AssessmentUseCase(learningDeps, fileStorage).submitQuiz(tenantOf(req), enrollmentOf(req), lessonOf(req), answers, actorFrom(req));
    res.status(201).json({ success: true, message: data.passed ? 'Kuis lulus' : 'Kuis selesai, nilai belum mencapai batas lulus', data });
  });

  static submitAssignment = asyncHandler(async (req: Request, res: Response) => {
    const body = assignmentSubmitSchema.parse(req.body);
    const data = await new AssessmentUseCase(learningDeps, fileStorage).submitAssignment(tenantOf(req), enrollmentOf(req), lessonOf(req), body, actorFrom(req));
    res.status(200).json({ success: true, message: 'Tugas terkirim dan menunggu penilaian pengajar', data });
  });

  static grades = asyncHandler(async (req: Request, res: Response) => {
    const data = await new StudentReportUseCase(learningDeps, reportStore).grades(tenantOf(req), enrollmentOf(req), actorFrom(req));
    res.status(200).json({ success: true, data });
  });

  static report = asyncHandler(async (req: Request, res: Response) => {
    const data = await new StudentReportUseCase(learningDeps, reportStore).getPublished(tenantOf(req), enrollmentOf(req), actorFrom(req));
    res.status(200).json({ success: true, data });
  });

  static reports = asyncHandler(async (req: Request, res: Response) => {
    const data = await new StudentReportUseCase(learningDeps, reportStore).listPublished(tenantOf(req), actorFrom(req).id);
    res.status(200).json({ success: true, data });
  });

  static overviewOfStudent = asyncHandler(async (req: Request, res: Response) => {
    const studentId = uuidParam.parse(req.params.studentId);
    const data = await new StudentOverviewUseCase(learningDeps).execute(tenantOf(req), studentId, new Date(), actorFrom(req));
    res.status(200).json({ success: true, data });
  });

  static reportsOfStudent = asyncHandler(async (req: Request, res: Response) => {
    const studentId = uuidParam.parse(req.params.studentId);
    const data = await new StudentReportUseCase(learningDeps, reportStore).listPublished(tenantOf(req), studentId, actorFrom(req));
    res.status(200).json({ success: true, data });
  });
}
