import { AppError } from '@/domain/errors';
import { lookupSyllabus } from '@/application/services/CourseContentAccess';
import { isMentorOf, loadCourseContent, requireEnrollmentAccess } from '@/application/services/LearningAccess';
import { summarizeSubmissions } from '@/application/services/LearningResults';
import { computeLessonStates, findResumeLesson, flattenSyllabus, isAssessmentType, neighbours } from '@/domain/learning';
import { computeProgress } from '@/domain/courseContent';
import type { Actor } from '@/application/services/LearningAccess';
import type { ContentGateway } from '@/domain/contentAuthoring';
import type { ContentCourseWithSyllabus } from '@/domain/courseContent';
import type { FlatLesson, LessonState, ProgressStatus } from '@/domain/learning';
import type {
  EnrollmentContext,
  LearningContextStore,
  ProgressRecord,
  ProgressStore,
  SubmissionRecord,
  SubmissionStore,
} from '@/domain/learningPorts';

export interface StudentLearningDeps {
  context: LearningContextStore;
  progress: ProgressStore;
  submissions: SubmissionStore;
  content: ContentGateway;
}

export function toSubmissionView(tenantId: string, submission: SubmissionRecord) {
  return {
    id: submission.id,
    kind: submission.kind,
    attempt: submission.attempt,
    status: submission.status,
    awaitingGrading: submission.kind === 'assignment' && submission.status === 'submitted',
    submittedAt: submission.submittedAt,
    gradedAt: submission.gradedAt,
    score: submission.score,
    maxScore: submission.maxScore,
    passed: submission.passed,
    feedback: submission.feedback,
    textContent: submission.textContent,
    url: submission.url,
    file: submission.fileKey
      ? { name: submission.fileName, size: submission.fileSize, url: `/api/tenants/${tenantId}/files/submissions/${submission.fileKey}` }
      : null,
  };
}

export function progressMap(rows: readonly ProgressRecord[]): Map<string, ProgressStatus> {
  return new Map(rows.map((row) => [row.lessonId, row.status] as const));
}

export interface RoomState {
  flat: FlatLesson[];
  states: Map<string, LessonState>;
  progressRows: ProgressRecord[];
}

export function buildRoomState(context: EnrollmentContext, course: ContentCourseWithSyllabus, progressRows: ProgressRecord[]): RoomState {
  const flat = flattenSyllabus(course.syllabus);
  const states = computeLessonStates(flat, progressMap(progressRows), context.learningType ?? 'sequential');
  return { flat, states, progressRows };
}

export function assertUnlocked(actor: Actor, room: RoomState, lessonId: string): void {
  if (actor.role === 'student' && room.states.get(lessonId) === 'locked') {
    throw new AppError('Lesson ini masih terkunci. Selesaikan lesson sebelumnya terlebih dahulu', 403);
  }
}

export function requireFlatLesson(room: RoomState, lessonId: string): FlatLesson {
  const found = room.flat.find((lesson) => lesson.id === lessonId);
  if (!found) throw new AppError('Lesson tidak ditemukan di course ini', 404);
  return found;
}

export class StudentOverviewUseCase {
  constructor(private deps: StudentLearningDeps) {}

  async execute(tenantId: string, studentId: string, now: Date = new Date(), viewer?: Actor) {
    const everything = await this.deps.context.listStudentEnrollments(tenantId, studentId);
    const restrictToTeacher = viewer?.role === 'teacher';
    const all = restrictToTeacher ? everything.filter((context) => isMentorOf(context, viewer.id)) : everything;
    if (restrictToTeacher && all.length === 0) {
      throw new AppError('Murid tidak ditemukan di kelas atau bimbingan yang Anda ampu', 404);
    }
    const visibleIds = new Set(all.map((context) => context.id));
    const enrollments = all.filter((context) => context.courseStatus === 'published' && context.courseId && context.strapiCourseId);

    const progressRows = await this.deps.progress.listByEnrollments(enrollments.map((context) => context.id));
    const rowsByEnrollment = new Map<string, ProgressRecord[]>();
    for (const row of progressRows) {
      rowsByEnrollment.set(row.enrollmentId, [...(rowsByEnrollment.get(row.enrollmentId) ?? []), row]);
    }

    const rooms = new Map<string, RoomState | null>();
    for (const context of enrollments) {
      const lookup = await lookupSyllabus(this.deps.content, tenantId, context.strapiCourseId as string);
      rooms.set(context.id, lookup.course ? buildRoomState(context, lookup.course, rowsByEnrollment.get(context.id) ?? []) : null);
    }

    const summaries = enrollments.map((context) => {
      const room = rooms.get(context.id) ?? null;
      const rows = rowsByEnrollment.get(context.id) ?? [];
      const completed = rows.filter((row) => row.status === 'completed').length;
      const resume = room ? findResumeLesson(room.flat, room.states) : null;
      return {
        enrollmentId: context.id,
        status: context.status,
        courseId: context.courseId,
        courseName: context.courseName,
        className: context.className,
        mentorName: context.mentorName,
        progress: computeProgress(completed, room ? room.flat.length : null),
        resumeLesson: resume ? { id: resume.id, title: resume.title, moduleTitle: resume.moduleTitle, lessonType: resume.lessonType } : null,
        lastActivityAt: rows.reduce<Date | null>((latest, row) => (row.updatedAt && (!latest || row.updatedAt > latest) ? row.updatedAt : latest), null),
      };
    });

    const active = summaries.filter((summary) => summary.status === 'active');
    const hero =
      [...active].filter((summary) => summary.resumeLesson).sort((a, b) => (b.lastActivityAt?.getTime() ?? 0) - (a.lastActivityAt?.getTime() ?? 0))[0] ?? null;

    const classIds = [...new Set(enrollments.filter((c) => c.status === 'active' && c.classId).map((c) => c.classId as string))];
    const milestones = await this.deps.context.listUpcomingMilestones(tenantId, classIds, now, 5);

    const pendingAssessments = active
      .flatMap((summary) => {
        const room = rooms.get(summary.enrollmentId);
        if (!room) return [];
        return room.flat
          .filter((lesson) => isAssessmentType(lesson.lessonType))
          .filter((lesson) => {
            const state = room.states.get(lesson.id);
            return state === 'available' || state === 'in_progress';
          })
          .map((lesson) => ({
            enrollmentId: summary.enrollmentId,
            courseName: summary.courseName,
            lessonId: lesson.id,
            title: lesson.title,
            lessonType: lesson.lessonType,
          }));
      })
      .slice(0, 5);

    const recentRows = await this.deps.submissions.listRecentFeedback(tenantId, studentId, 5);
    const feedbackRows = restrictToTeacher ? recentRows.filter((row) => visibleIds.has(row.enrollmentId)) : recentRows;
    const contextById = new Map(enrollments.map((context) => [context.id, context] as const));
    const recentFeedback = feedbackRows.map((submission) => {
      const room = rooms.get(submission.enrollmentId);
      const lessonTitle = room?.flat.find((lesson) => lesson.id === submission.lessonId)?.title ?? null;
      return {
        submissionId: submission.id,
        enrollmentId: submission.enrollmentId,
        courseName: contextById.get(submission.enrollmentId)?.courseName ?? null,
        lessonId: submission.lessonId,
        lessonTitle,
        score: submission.score,
        maxScore: submission.maxScore,
        feedback: submission.feedback,
        gradedAt: submission.gradedAt,
      };
    });

    return {
      resume: hero,
      enrollments: summaries,
      todo: {
        deadlines: milestones.map((milestone) => ({
          id: milestone.id,
          title: milestone.title,
          className: milestone.className,
          dueDate: milestone.dueDate,
        })),
        pendingAssessments,
      },
      recentFeedback,
    };
  }
}

export class LearningRoomUseCase {
  constructor(private deps: StudentLearningDeps) {}

  async outline(tenantId: string, enrollmentId: string, actor: Actor) {
    const context = await requireEnrollmentAccess(this.deps.context, tenantId, enrollmentId, actor);
    const course = await loadCourseContent(this.deps.content, tenantId, context);
    const room = buildRoomState(context, course, await this.deps.progress.listByEnrollment(enrollmentId));

    const completed = room.progressRows.filter((row) => row.status === 'completed').length;
    const resume = findResumeLesson(room.flat, room.states);

    return {
      enrollment: { id: context.id, status: context.status, studentName: context.studentName, className: context.className, mentorName: context.mentorName },
      course: { id: context.courseId, name: course.name, learningType: context.learningType ?? 'sequential' },
      progress: computeProgress(completed, room.flat.length),
      resumeLessonId: resume?.id ?? null,
      modules: course.syllabus.modules.map((module) => ({
        id: module.id,
        title: module.title,
        lessons: module.lessons.map((lesson) => ({
          id: lesson.id,
          title: lesson.title,
          lessonType: lesson.lessonType,
          state: room.states.get(lesson.id) ?? 'available',
        })),
      })),
    };
  }

  async lesson(tenantId: string, enrollmentId: string, lessonId: string, actor: Actor) {
    const context = await requireEnrollmentAccess(this.deps.context, tenantId, enrollmentId, actor);
    const course = await loadCourseContent(this.deps.content, tenantId, context);
    const room = buildRoomState(context, course, await this.deps.progress.listByEnrollment(enrollmentId));

    const flat = requireFlatLesson(room, lessonId);
    assertUnlocked(actor, room, lessonId);

    const lesson = await this.deps.content.getLesson(lessonId);
    if (!lesson) throw new AppError('Materi lesson tidak ditemukan di layanan konten', 404);

    const state = room.states.get(lessonId) ?? 'available';
    if (actor.role === 'student' && context.status === 'active' && state !== 'completed') {
      await this.deps.progress.markInProgress(enrollmentId, lessonId);
    }

    const submissionRows = (await this.deps.submissions.listByEnrollment(enrollmentId)).filter((row) => row.lessonId === lessonId);
    const summary = summarizeSubmissions(submissionRows).get(lessonId) ?? null;
    const { previousId, nextId } = neighbours(room.flat, lessonId);

    return {
      id: lesson.id,
      title: lesson.title,
      lessonType: lesson.lessonType,
      moduleId: flat.moduleId,
      moduleTitle: flat.moduleTitle,
      state: actor.role === 'student' && state === 'available' && context.status === 'active' ? 'in_progress' : state,
      content: lesson.content,
      videoUrl: lesson.videoUrl,
      file: lesson.fileUrl ? { url: lesson.fileUrl, name: lesson.fileName } : null,
      quiz: lesson.quiz
        ? {
            passingScore: lesson.quiz.passingScore,
            totalQuestions: lesson.quiz.questions.length,
            questions: lesson.quiz.questions.map((question) => ({
              id: question.id,
              text: question.text,
              multipleAnswers: question.options.filter((option) => option.correct).length > 1,
              options: question.options.map((option) => ({ id: option.id, text: option.text })),
            })),
          }
        : null,
      assignment: lesson.assignment,
      attempts: summary?.attempts ?? 0,
      bestPercent: summary?.bestPercent ?? null,
      submission: summary ? toSubmissionView(tenantId, summary.latest) : null,
      previousLessonId: previousId,
      nextLessonId: nextId,
    };
  }

  async complete(tenantId: string, enrollmentId: string, lessonId: string, actor: Actor) {
    const context = await requireEnrollmentAccess(this.deps.context, tenantId, enrollmentId, actor, { write: true });
    const course = await loadCourseContent(this.deps.content, tenantId, context);
    const room = buildRoomState(context, course, await this.deps.progress.listByEnrollment(enrollmentId));

    const flat = requireFlatLesson(room, lessonId);
    assertUnlocked(actor, room, lessonId);

    if (isAssessmentType(flat.lessonType)) {
      throw new AppError('Kuis dan tugas diselesaikan lewat pengumpulan jawaban, bukan ditandai selesai', 409);
    }

    await this.deps.progress.markCompleted({ enrollmentId, lessonId });

    const updated = buildRoomState(context, course, await this.deps.progress.listByEnrollment(enrollmentId));
    const completed = updated.progressRows.filter((row) => row.status === 'completed').length;
    return {
      lessonId,
      state: 'completed' as const,
      progress: computeProgress(completed, updated.flat.length),
      nextLessonId: findResumeLesson(updated.flat, updated.states)?.id ?? null,
      courseCompleted: completed >= updated.flat.length && updated.flat.length > 0,
    };
  }
}
