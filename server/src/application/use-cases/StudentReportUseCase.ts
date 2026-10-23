import { AppError } from '@/domain/errors';
import { isMentorOf, loadCourseContent, requireEnrollmentAccess } from '@/application/services/LearningAccess';
import { summarizeSubmissions } from '@/application/services/LearningResults';
import { buildRoomState } from '@/application/use-cases/StudentLearningUseCase';
import { isAssessmentType } from '@/domain/learning';
import { computeProgress } from '@/domain/courseContent';
import type { StudentLearningDeps } from '@/application/use-cases/StudentLearningUseCase';
import type { Actor } from '@/application/services/LearningAccess';
import type { ReportRecord, ReportStore } from '@/domain/learningPorts';

export function toReportView(report: ReportRecord) {
  return {
    id: report.id,
    enrollmentId: report.enrollmentId,
    gradingStyle: report.gradingStyle,
    status: report.status,
    finalScore: report.finalScore,
    mentorNotes: report.mentorNotes,
    publishedAt: report.publishedAt,
    metadata: report.metadata,
  };
}

export class StudentReportUseCase {
  constructor(
    private deps: StudentLearningDeps,
    private reports: ReportStore
  ) {}

  async listPublished(tenantId: string, studentId: string, viewer?: Actor) {
    let rows = await this.reports.listPublishedForStudent(tenantId, studentId);
    if (viewer?.role === 'teacher') {
      const mine = new Set(
        (await this.deps.context.listStudentEnrollments(tenantId, studentId))
          .filter((context) => isMentorOf(context, viewer.id))
          .map((context) => context.id)
      );
      if (mine.size === 0) throw new AppError('Murid tidak ditemukan di kelas atau bimbingan yang Anda ampu', 404);
      rows = rows.filter((row) => mine.has(row.enrollmentId));
    }
    return rows.map((row) => ({
      reportId: row.id,
      enrollmentId: row.enrollmentId,
      courseName: row.courseName,
      className: row.className,
      gradingStyle: row.gradingStyle,
      finalScore: row.finalScore,
      publishedAt: row.publishedAt,
    }));
  }

  async getPublished(tenantId: string, enrollmentId: string, actor: Actor) {
    await requireEnrollmentAccess(this.deps.context, tenantId, enrollmentId, actor);
    const report = await this.reports.findByEnrollment(enrollmentId);
    if (!report || report.tenantId !== tenantId || report.status !== 'published') {
      throw new AppError('Rapor untuk enrollment ini belum diterbitkan', 404);
    }
    return toReportView(report);
  }

  async grades(tenantId: string, enrollmentId: string, actor: Actor) {
    const context = await requireEnrollmentAccess(this.deps.context, tenantId, enrollmentId, actor);
    const course = await loadCourseContent(this.deps.content, tenantId, context);
    const progressRows = await this.deps.progress.listByEnrollment(enrollmentId);
    const room = buildRoomState(context, course, progressRows);
    const summaries = summarizeSubmissions(await this.deps.submissions.listByEnrollment(enrollmentId));

    const items = room.flat
      .filter((lesson) => isAssessmentType(lesson.lessonType))
      .map((lesson) => {
        const summary = summaries.get(lesson.id);
        return {
          lessonId: lesson.id,
          title: lesson.title,
          moduleTitle: lesson.moduleTitle,
          kind: lesson.lessonType,
          status: !summary ? ('not_submitted' as const) : summary.latest.status === 'graded' ? ('graded' as const) : ('waiting_for_grading' as const),
          attempts: summary?.attempts ?? 0,
          bestPercent: summary?.bestPercent ?? null,
          latestScore: summary?.latest.score ?? null,
          maxScore: summary?.latest.maxScore ?? null,
          passed: summary?.latest.passed ?? null,
          feedback: summary?.latest.feedback ?? null,
          gradedAt: summary?.latest.gradedAt ?? null,
        };
      });

    const completed = progressRows.filter((row) => row.status === 'completed').length;
    return { enrollmentId, progress: computeProgress(completed, room.flat.length), items };
  }
}
