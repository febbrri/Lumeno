import { AppError } from '@/domain/errors';
import { lookupSyllabus } from '@/application/services/CourseContentAccess';
import { loadCourseContent, requireEnrollmentAccess, teacherScopeFor } from '@/application/services/LearningAccess';
import { summarizeSubmissions } from '@/application/services/LearningResults';
import { sanitizeRichTextOrNull } from '@/application/services/richText';
import { buildRoomState, toSubmissionView } from '@/application/use-cases/StudentLearningUseCase';
import { computeProgress } from '@/domain/courseContent';
import { STUCK_DAYS, percentOf } from '@/domain/learning';
import type { StudentLearningDeps } from '@/application/use-cases/StudentLearningUseCase';
import type { Actor } from '@/application/services/LearningAccess';
import type { EmailSender } from '@/infrastructure/queue/emailQueue';
import type {
  LearningContextStore,
  QueueFilter,
  ReportStore,
  ScopeEnrollmentRow,
  SubmissionStore,
  TeacherScope,
} from '@/domain/learningPorts';

const DAY_MS = 24 * 60 * 60 * 1000;

function progressOf(row: Pick<ScopeEnrollmentRow, 'completedLessons' | 'totalLessons'>) {
  return computeProgress(row.completedLessons, row.totalLessons);
}

export class TeacherOverviewUseCase {
  constructor(
    private context: LearningContextStore,
    private submissions: SubmissionStore
  ) {}

  async execute(tenantId: string, scope: TeacherScope, now: Date = new Date(), attentionLimit = 20) {
    const [rows, pending, classes] = await Promise.all([
      this.context.listScopeEnrollments(tenantId, scope, { status: 'active' }),
      this.submissions.countPending(tenantId, scope),
      this.context.listScopeClasses(tenantId, scope),
    ]);

    const upcoming = classes
      .filter((entry) => entry.status === 'active' && entry.startDate !== null && entry.startDate >= now)
      .sort((a, b) => (a.startDate as Date).getTime() - (b.startDate as Date).getTime());

    const attention = rows
      .map((row) => {
        const reasons: Array<'stuck' | 'failed_quiz'> = [];
        const baseline = row.lastActivityAt ?? row.startDate ?? row.createdAt;
        const started = row.startDate === null || row.startDate <= now;
        const unfinished = row.totalLessons === null || row.completedLessons < row.totalLessons;
        const idleMs = baseline ? now.getTime() - baseline.getTime() : 0;

        if (started && unfinished && baseline && idleMs > STUCK_DAYS * DAY_MS) reasons.push('stuck');
        if (row.failedQuizzes > 0) reasons.push('failed_quiz');

        return {
          enrollmentId: row.enrollmentId,
          studentId: row.studentId,
          studentName: row.studentName,
          courseName: row.courseName,
          className: row.className,
          reasons,
          daysInactive: baseline ? Math.floor(idleMs / DAY_MS) : null,
          failedQuizzes: row.failedQuizzes,
          lastActivityAt: row.lastActivityAt,
        };
      })
      .filter((item) => item.reasons.length > 0)
      .sort((a, b) => b.reasons.length - a.reasons.length || (b.daysInactive ?? 0) - (a.daysInactive ?? 0));

    return {
      metrics: {
        activeStudents: new Set(rows.map((row) => row.studentId)).size,
        tasksNeedGrading: pending,
        upcomingClasses: upcoming.length,
      },
      upcomingClasses: upcoming.slice(0, 5).map((entry) => ({
        id: entry.id,
        name: entry.name,
        courseName: entry.courseName,
        startDate: entry.startDate,
        scheduleNote: entry.scheduleNote,
      })),
      attentionNeeded: { total: attention.length, items: attention.slice(0, attentionLimit) },
    };
  }
}

export class TeacherClassesUseCase {
  constructor(private deps: StudentLearningDeps & { reports: ReportStore }) {}

  async listClasses(tenantId: string, actor: Actor) {
    const classes = await this.deps.context.listScopeClasses(tenantId, teacherScopeFor(actor));
    return classes.map((entry) => ({
      id: entry.id,
      name: entry.name,
      courseId: entry.courseId,
      courseName: entry.courseName,
      status: entry.status,
      scheduleNote: entry.scheduleNote,
      startDate: entry.startDate,
      endDate: entry.endDate,
      activeStudents: entry.activeStudents,
      pendingGrading: entry.pendingGrading,
      totalLessons: entry.totalLessons,
    }));
  }

  async getClass(tenantId: string, classId: string, actor: Actor) {
    const scope = teacherScopeFor(actor);
    const classes = await this.deps.context.listScopeClasses(tenantId, scope);
    const found = classes.find((entry) => entry.id === classId);
    if (!found) throw new AppError('Kelas tidak ditemukan atau bukan kelas yang Anda ampu', 404);

    const rows = await this.deps.context.listScopeEnrollments(tenantId, scope, { classId });
    return {
      class: {
        id: found.id,
        name: found.name,
        courseName: found.courseName,
        status: found.status,
        scheduleNote: found.scheduleNote,
        startDate: found.startDate,
        endDate: found.endDate,
        totalLessons: found.totalLessons,
        pendingGrading: found.pendingGrading,
      },
      roster: rows.map((row) => ({
        enrollmentId: row.enrollmentId,
        studentId: row.studentId,
        studentName: row.studentName,
        studentEmail: row.studentEmail,
        status: row.status,
        progress: progressOf(row),
        lastActivityAt: row.lastActivityAt,
        pendingGrading: row.pendingGrading,
        failedQuizzes: row.failedQuizzes,
      })),
    };
  }

  async listIndividual(tenantId: string, actor: Actor) {
    const rows = await this.deps.context.listScopeEnrollments(tenantId, teacherScopeFor(actor), { individualOnly: true });
    return rows.map((row) => ({
      enrollmentId: row.enrollmentId,
      studentId: row.studentId,
      studentName: row.studentName,
      courseName: row.courseName,
      status: row.status,
      progress: progressOf(row),
      lastActivityAt: row.lastActivityAt,
      pendingGrading: row.pendingGrading,
    }));
  }

  async studentDetail(tenantId: string, enrollmentId: string, actor: Actor) {
    const context = await requireEnrollmentAccess(this.deps.context, tenantId, enrollmentId, actor);
    const course = await loadCourseContent(this.deps.content, tenantId, context);
    const progressRows = await this.deps.progress.listByEnrollment(enrollmentId);
    const room = buildRoomState(context, course, progressRows);
    const submissions = await this.deps.submissions.listByEnrollment(enrollmentId);
    const summaries = summarizeSubmissions(submissions);
    const report = await this.deps.reports.findByEnrollment(enrollmentId);

    const completed = progressRows.filter((row) => row.status === 'completed').length;
    const lastActivityAt = [...progressRows.map((row) => row.updatedAt), ...submissions.map((row) => row.submittedAt)]
      .filter((date): date is Date => date !== null)
      .reduce<Date | null>((latest, date) => (!latest || date > latest ? date : latest), null);

    return {
      enrollment: { id: context.id, status: context.status, className: context.className, courseName: context.courseName },
      student: { id: context.studentId, name: context.studentName, email: context.studentEmail },
      progress: computeProgress(completed, room.flat.length),
      lastActivityAt,
      report: report ? { status: report.status, finalScore: report.finalScore } : null,
      lessons: room.flat.map((lesson) => {
        const summary = summaries.get(lesson.id);
        return {
          lessonId: lesson.id,
          title: lesson.title,
          moduleTitle: lesson.moduleTitle,
          lessonType: lesson.lessonType,
          state: room.states.get(lesson.id),
          submission: summary
            ? {
                submissionId: summary.latest.id,
                status: summary.latest.status,
                attempts: summary.attempts,
                bestPercent: summary.bestPercent,
                submittedAt: summary.latest.submittedAt,
              }
            : null,
        };
      }),
    };
  }
}

export interface GradeSubmissionInput {
  score: number;
  feedback?: string | null | undefined;
}

export class GradingCenterUseCase {
  constructor(private deps: StudentLearningDeps) {}

  async queue(tenantId: string, actor: Actor, filter: QueueFilter) {
    const effective: QueueFilter = { ...filter, status: filter.status ?? 'submitted' };
    const result = await this.deps.submissions.listQueue(tenantId, teacherScopeFor(actor), effective);

    const titles = new Map<string, Map<string, string>>();
    for (const strapiId of new Set(result.items.map((item) => item.strapiCourseId).filter((id): id is string => id !== null))) {
      const lookup = await lookupSyllabus(this.deps.content, tenantId, strapiId);
      titles.set(
        strapiId,
        new Map(lookup.course?.syllabus.modules.flatMap((module) => module.lessons.map((lesson) => [lesson.id, lesson.title] as const)) ?? [])
      );
    }

    return {
      items: result.items.map((item) => ({
        ...item,
        lessonTitle: item.strapiCourseId ? (titles.get(item.strapiCourseId)?.get(item.lessonId) ?? null) : null,
      })),
      pagination: {
        page: effective.page,
        limit: effective.limit,
        totalItems: result.total,
        totalPages: Math.max(1, Math.ceil(result.total / effective.limit)),
      },
    };
  }

  async detail(tenantId: string, submissionId: string, actor: Actor, filter: Pick<QueueFilter, 'courseId' | 'classId'> = {}) {
    const { submission, context } = await this.loadSubmission(tenantId, submissionId, actor);
    const course = await loadCourseContent(this.deps.content, tenantId, context);
    const located = course.syllabus.modules.flatMap((module) => module.lessons.map((lesson) => ({ lesson, module }))).find((entry) => entry.lesson.id === submission.lessonId);
    const lesson = await this.deps.content.getLesson(submission.lessonId);

    const nextId = await this.deps.submissions.findNextPending(tenantId, teacherScopeFor(actor), filter, submission.id);

    return {
      submission: toSubmissionView(tenantId, submission),
      student: { id: context.studentId, name: context.studentName },
      course: { id: context.courseId, name: context.courseName },
      class: context.classId ? { id: context.classId, name: context.className } : null,
      lesson: {
        id: submission.lessonId,
        title: located?.lesson.title ?? lesson?.title ?? null,
        moduleTitle: located?.module.title ?? null,
        instructions: lesson?.content ?? null,
        maxScore: submission.maxScore ?? lesson?.assignment?.maxScore ?? 100,
      },
      nextSubmissionId: nextId,
    };
  }

  async grade(
    tenantId: string,
    submissionId: string,
    actor: Actor,
    input: GradeSubmissionInput,
    filter: Pick<QueueFilter, 'courseId' | 'classId'> = {}
  ) {
    const { submission, context } = await this.loadSubmission(tenantId, submissionId, actor);

    const lesson = await this.deps.content.getLesson(submission.lessonId);
    const maxScore = submission.maxScore ?? lesson?.assignment?.maxScore ?? 100;
    if (input.score < 0 || input.score > maxScore) {
      throw new AppError(`Nilai harus antara 0 dan ${maxScore}`, 400);
    }

    const feedback = sanitizeRichTextOrNull(input.feedback);
    const graded = await this.deps.submissions.applyGrade(submission.id, {
      score: input.score,
      maxScore,
      feedback,
      gradedBy: actor.id,
    });

    await this.deps.progress.markCompleted({
      enrollmentId: context.id,
      lessonId: submission.lessonId,
      score: percentOf(input.score, maxScore),
      feedback,
    });

    const nextId = await this.deps.submissions.findNextPending(tenantId, teacherScopeFor(actor), filter, submission.id);
    return { submission: toSubmissionView(tenantId, graded), nextSubmissionId: nextId };
  }

  private async loadSubmission(tenantId: string, submissionId: string, actor: Actor) {
    const submission = await this.deps.submissions.findById(tenantId, submissionId);
    if (!submission) throw new AppError('Submission tidak ditemukan di tenant ini', 404);
    if (submission.kind !== 'assignment') {
      throw new AppError('Kuis dinilai otomatis dan tidak masuk antrean penilaian', 409);
    }
    const context = await requireEnrollmentAccess(this.deps.context, tenantId, submission.enrollmentId, actor);
    return { submission, context };
  }
}

const escapeHtml = (value: string) =>
  value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

export class SendStudentMessageUseCase {
  constructor(
    private context: LearningContextStore,
    private email: EmailSender
  ) {}

  async execute(tenantId: string, studentId: string, actor: Actor, input: { subject?: string | undefined; message: string }) {
    const rows = await this.context.listScopeEnrollments(tenantId, teacherScopeFor(actor), {});
    const row = rows.find((candidate) => candidate.studentId === studentId);
    if (!row) throw new AppError('Murid ini tidak ditemukan atau bukan murid yang Anda ampu', 404);

    const sender = actor.name?.trim() || 'Pengajar Anda';
    const subject = input.subject?.trim() || `Pesan dari ${sender}`;
    const body = escapeHtml(input.message.trim()).replace(/\r?\n/g, '<br>');

    await this.email.send({
      to: row.studentEmail,
      subject,
      html: `<p>Halo ${escapeHtml(row.studentName)},</p><p>${body}</p><p style="color:#64748b">— ${escapeHtml(sender)} melalui Lumeno</p>`,
    });

    return { studentId, sentTo: row.studentEmail };
  }
}
