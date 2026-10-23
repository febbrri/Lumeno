import { AppError } from '@/domain/errors';
import { loadCourseContent, requireEnrollmentAccess } from '@/application/services/LearningAccess';
import { assertUnlocked, buildRoomState, requireFlatLesson, toSubmissionView } from '@/application/use-cases/StudentLearningUseCase';
import { isHttpUrl } from '@/application/services/richText';
import { findResumeLesson, gradeQuiz } from '@/domain/learning';
import { isValidStorageKey } from '@/domain/fileStorage';
import type { StudentLearningDeps } from '@/application/use-cases/StudentLearningUseCase';
import type { Actor } from '@/application/services/LearningAccess';
import type { FileStoragePort } from '@/domain/fileStorage';
import type { QuizAnswerInput } from '@/domain/learning';
import { DEFAULT_MAX_SCORE } from '@/domain/contentAuthoring';

export const MAX_QUIZ_ATTEMPTS = 50;
export const MAX_TEXT_SUBMISSION_CHARS = 50_000;

export interface AssignmentSubmissionInput {
  text?: string | undefined;
  url?: string | undefined;
  fileKey?: string | undefined;
  fileName?: string | undefined;
  fileSize?: number | undefined;
}

export class AssessmentUseCase {
  constructor(
    private deps: StudentLearningDeps,
    private files: FileStoragePort
  ) {}

  async submitQuiz(tenantId: string, enrollmentId: string, lessonId: string, answers: QuizAnswerInput[], actor: Actor) {
    const context = await requireEnrollmentAccess(this.deps.context, tenantId, enrollmentId, actor, { write: true });
    const course = await loadCourseContent(this.deps.content, tenantId, context);
    const room = buildRoomState(context, course, await this.deps.progress.listByEnrollment(enrollmentId));

    const flat = requireFlatLesson(room, lessonId);
    assertUnlocked(actor, room, lessonId);
    if (flat.lessonType !== 'quiz') throw new AppError('Lesson ini bukan kuis', 409);

    const lesson = await this.deps.content.getLesson(lessonId);
    if (!lesson?.quiz || lesson.quiz.questions.length === 0) {
      throw new AppError('Kuis ini belum punya soal. Hubungi pengajar Anda', 409);
    }

    const outcome = gradeQuiz(lesson.quiz, answers);

    const previous = (await this.deps.submissions.listByEnrollment(enrollmentId)).filter((row) => row.lessonId === lessonId);
    const attempt = previous.reduce((max, row) => Math.max(max, row.attempt), 0) + 1;
    if (attempt > MAX_QUIZ_ATTEMPTS) {
      throw new AppError(`Batas percobaan kuis (${MAX_QUIZ_ATTEMPTS}) sudah tercapai`, 409);
    }

    const submission = await this.deps.submissions.create({
      tenantId,
      enrollmentId,
      lessonId,
      kind: 'quiz',
      attempt,
      status: 'graded',
      answers: answers.map((answer) => ({ questionId: answer.questionId, optionIds: answer.optionIds })),
      score: outcome.score,
      maxScore: 100,
      passed: outcome.passed,
    });

    if (outcome.passed) {
      await this.deps.progress.markCompleted({ enrollmentId, lessonId, score: outcome.score });
    } else {
      await this.deps.progress.markInProgress(enrollmentId, lessonId);
    }

    const updated = buildRoomState(context, course, await this.deps.progress.listByEnrollment(enrollmentId));
    return {
      submissionId: submission.id,
      attempt,
      score: outcome.score,
      correctCount: outcome.correctCount,
      totalQuestions: outcome.total,
      passingScore: outcome.passingScore,
      passed: outcome.passed,
      results: outcome.results,
      nextLessonId: outcome.passed ? (findResumeLesson(updated.flat, updated.states)?.id ?? null) : null,
    };
  }

  async submitAssignment(tenantId: string, enrollmentId: string, lessonId: string, input: AssignmentSubmissionInput, actor: Actor) {
    const context = await requireEnrollmentAccess(this.deps.context, tenantId, enrollmentId, actor, { write: true });
    const course = await loadCourseContent(this.deps.content, tenantId, context);
    const room = buildRoomState(context, course, await this.deps.progress.listByEnrollment(enrollmentId));

    const flat = requireFlatLesson(room, lessonId);
    assertUnlocked(actor, room, lessonId);
    if (flat.lessonType !== 'assignment') throw new AppError('Lesson ini bukan tugas', 409);

    const lesson = await this.deps.content.getLesson(lessonId);
    const allowed = lesson?.assignment?.submissionTypes ?? ['file', 'text', 'url'];

    const text = input.text?.trim() ? input.text.trim() : null;
    const url = input.url?.trim() ? input.url.trim() : null;
    const fileKey = input.fileKey ?? null;

    if (!text && !url && !fileKey) throw new AppError('Isi jawaban tugas (teks, tautan, atau file) terlebih dahulu', 400);
    if (text && !allowed.includes('text')) throw new AppError('Tugas ini tidak menerima jawaban teks', 400);
    if (url && !allowed.includes('url')) throw new AppError('Tugas ini tidak menerima tautan', 400);
    if (fileKey && !allowed.includes('file')) throw new AppError('Tugas ini tidak menerima file', 400);
    if (text && text.length > MAX_TEXT_SUBMISSION_CHARS) {
      throw new AppError(`Jawaban teks maksimal ${MAX_TEXT_SUBMISSION_CHARS} karakter`, 400);
    }
    if (url && !isHttpUrl(url)) throw new AppError('Tautan harus berupa URL http/https yang valid', 400);

    if (fileKey) {
      const ownedByActor = fileKey.startsWith(`${actor.id}/`);
      if (!ownedByActor || !isValidStorageKey('submissions', fileKey) || !(await this.files.exists(tenantId, 'submissions', fileKey))) {
        throw new AppError('File jawaban tidak ditemukan. Upload ulang file-nya', 400);
      }
    }

    const existing = (await this.deps.submissions.listByEnrollment(enrollmentId)).filter((row) => row.lessonId === lessonId);
    const latest = existing.sort((a, b) => b.attempt - a.attempt)[0];

    const content = {
      textContent: text,
      url,
      fileKey,
      fileName: fileKey ? (input.fileName?.trim() || fileKey) : null,
      fileSize: fileKey ? (input.fileSize ?? null) : null,
    };

    let saved;
    if (latest) {
      if (latest.status === 'graded') {
        throw new AppError('Tugas ini sudah dinilai dan tidak bisa diubah lagi', 409);
      }
      saved = await this.deps.submissions.replaceContent(latest.id, content);
    } else {
      saved = await this.deps.submissions.create({
        tenantId,
        enrollmentId,
        lessonId,
        kind: 'assignment',
        attempt: 1,
        status: 'submitted',
        maxScore: lesson?.assignment?.maxScore ?? DEFAULT_MAX_SCORE,
        ...content,
      });
    }

    await this.deps.progress.markInProgress(enrollmentId, lessonId);
    return toSubmissionView(tenantId, saved);
  }
}
