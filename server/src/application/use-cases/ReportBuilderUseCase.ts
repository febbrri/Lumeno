import { AppError } from '@/domain/errors';
import { loadCourseContent, requireEnrollmentAccess, resolveGradingStyle } from '@/application/services/LearningAccess';
import { summarizeSubmissions, toLessonResults } from '@/application/services/LearningResults';
import { sanitizeRichTextOrNull } from '@/application/services/richText';
import { toReportView } from '@/application/use-cases/StudentReportUseCase';
import { flattenSyllabus } from '@/domain/learning';
import { GRADING_PRESET_LABELS, buildReport } from '@/domain/grading';
import type { StudentLearningDeps } from '@/application/use-cases/StudentLearningUseCase';
import type { Actor } from '@/application/services/LearningAccess';
import type { GradingPreset, ReportBuildResult } from '@/domain/grading';
import type { EnrollmentContext, ReportRecord, ReportStore } from '@/domain/learningPorts';

export interface ReportInput {
  mentorNotes?: string | null | undefined;
  skillOverrides?: Record<string, number> | undefined;
}

export class ReportBuilderUseCase {
  constructor(
    private deps: StudentLearningDeps,
    private reports: ReportStore
  ) {}

  async preview(tenantId: string, enrollmentId: string, actor: Actor) {
    const { context, style, saved, built } = await this.prepare(tenantId, enrollmentId, actor, {});

    return {
      enrollment: { id: context.id, status: context.status },
      student: { id: context.studentId, name: context.studentName },
      course: { id: context.courseId, name: context.courseName },
      class: context.classId ? { id: context.classId, name: context.className } : null,
      gradingStyle: style,
      gradingStyleLabel: GRADING_PRESET_LABELS[style],
      status: saved?.status ?? 'not_started',
      saved: saved ? toReportView(saved) : null,
      draft: { metadata: built.metadata, finalScore: built.finalScore, missing: built.missing, ready: built.missing.length === 0 },
    };
  }

  async saveDraft(tenantId: string, enrollmentId: string, actor: Actor, input: ReportInput) {
    const { context, style, saved, built, notes } = await this.prepare(tenantId, enrollmentId, actor, input);
    this.assertEditable(saved);

    const record = await this.reports.saveDraft({
      tenantId,
      enrollmentId: context.id,
      gradingStyle: style,
      finalScore: built.finalScore,
      mentorNotes: notes,
      metadata: built.metadata,
      issuedBy: actor.id,
    });
    return { report: toReportView(record), missing: built.missing, ready: built.missing.length === 0 };
  }

  async publish(tenantId: string, enrollmentId: string, actor: Actor, input: ReportInput) {
    const { context, style, saved, built, notes } = await this.prepare(tenantId, enrollmentId, actor, input);
    this.assertEditable(saved);

    if (built.missing.length > 0) {
      throw new AppError(`Rapor belum bisa diterbitkan: ${built.missing.join('; ')}`, 409);
    }

    const draft =
      (await this.reports.saveDraft({
        tenantId,
        enrollmentId: context.id,
        gradingStyle: style,
        finalScore: built.finalScore,
        mentorNotes: notes,
        metadata: built.metadata,
        issuedBy: actor.id,
      })) ?? saved;

    const published = await this.reports.publish(draft.id, { issuedBy: actor.id, finalScore: built.finalScore, metadata: built.metadata });
    return { report: toReportView(published) };
  }

  private assertEditable(saved: ReportRecord | null): void {
    if (saved?.status === 'published') {
      throw new AppError('Rapor ini sudah diterbitkan dan tidak bisa diubah lagi', 409);
    }
  }

  private async prepare(tenantId: string, enrollmentId: string, actor: Actor, input: ReportInput) {
    const context = await requireEnrollmentAccess(this.deps.context, tenantId, enrollmentId, actor);
    if (actor.role === 'student') throw new AppError('Peran Anda tidak bisa menyusun rapor', 403);

    const style = resolveGradingStyle(context);
    if (!style) throw new AppError('Course ini belum punya aturan penilaian. Atur dulu di Course Builder > Grading Rules', 409);

    const course = await loadCourseContent(this.deps.content, tenantId, context);
    const saved = await this.reports.findByEnrollment(enrollmentId);

    const titles = new Map(flattenSyllabus(course.syllabus).map((lesson) => [lesson.id, lesson.title] as const));
    const summaries = summarizeSubmissions(await this.deps.submissions.listByEnrollment(enrollmentId));

    const notes = input.mentorNotes !== undefined ? sanitizeRichTextOrNull(input.mentorNotes) : (saved?.mentorNotes ?? null);
    const skillOverrides = this.resolveOverrides(context, style, input, saved);

    const built: ReportBuildResult = buildReport({
      style,
      rules: context.courseGradingRules,
      results: toLessonResults(summaries, titles),
      lessonTitles: titles,
      skillOverrides,
      mentorNotes: notes,
      context: {
        student: { id: context.studentId, name: context.studentName },
        course: { id: context.courseId as string, name: course.name },
        classInfo: context.classId ? { id: context.classId, name: context.className ?? '' } : null,
        teacher: { id: actor.id, name: actor.name ?? context.mentorName ?? '' },
        generatedAt: new Date(),
      },
    });

    if (style === 'competency' && skillOverrides && Object.keys(skillOverrides).length > 0) {
      built.metadata.skillOverrides = skillOverrides;
    }

    return { context, style, saved, built, notes };
  }

  private resolveOverrides(context: EnrollmentContext, style: GradingPreset, input: ReportInput, saved: ReportRecord | null): Record<string, number> | undefined {
    if (style !== 'competency') {
      if (input.skillOverrides && Object.keys(input.skillOverrides).length > 0) {
        throw new AppError('Skor skill manual hanya berlaku untuk gaya penilaian Matriks Competency', 400);
      }
      return undefined;
    }

    const known = new Set((context.courseGradingRules.competency?.skills ?? []).map((skill) => skill.code));
    const fromSaved = saved?.metadata.skillOverrides;
    const base: Record<string, number> =
      typeof fromSaved === 'object' && fromSaved !== null && !Array.isArray(fromSaved) ? { ...(fromSaved as Record<string, number>) } : {};
    const merged = input.skillOverrides ? { ...base, ...input.skillOverrides } : base;

    for (const [code, value] of Object.entries(merged)) {
      if (!known.has(code)) throw new AppError(`Skill "${code}" tidak ada di matriks competency course ini`, 400);
      if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > 100) {
        throw new AppError(`Skor skill "${code}" harus berupa angka 0 sampai 100`, 400);
      }
    }
    return merged;
  }
}
