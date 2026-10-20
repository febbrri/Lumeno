import { AppError } from '@/domain/errors';
import { lookupSyllabus } from '@/application/services/CourseContentAccess';
import { findCourseInTenant } from '@/application/use-cases/CurriculumCourseUseCase';
import { isHttpUrl, sanitizeRichTextOrNull } from '@/application/services/richText';
import { allReferencedLessonIds } from '@/domain/grading';
import { SYLLABUS_LESSON_TYPES } from '@/domain/courseContent';
import {
  DEFAULT_MAX_SCORE,
  DEFAULT_PASSING_SCORE,
  MAX_QUIZ_OPTIONS,
  MAX_QUIZ_QUESTIONS,
  SUBMISSION_TYPES,
} from '@/domain/contentAuthoring';
import type { AssignmentConfig, ContentGateway, LessonWrite, QuizConfig, QuizOption, QuizQuestion, SubmissionType } from '@/domain/contentAuthoring';
import type { CourseSyllabus, SyllabusLessonType } from '@/domain/courseContent';
import type { CurriculumCourse, CurriculumStore } from '@/domain/curriculum';
import type { FileStoragePort } from '@/domain/fileStorage';
import { isValidStorageKey } from '@/domain/fileStorage';

export interface QuizInput {
  passingScore?: number | undefined;
  questions: Array<{
    id?: string | undefined;
    text: string;
    explanation?: string | null | undefined;
    options: Array<{ id?: string | undefined; text: string; correct: boolean }>;
  }>;
}

export interface AssignmentInput {
  maxScore?: number | undefined;
  submissionTypes?: SubmissionType[] | undefined;
}

export interface LessonInput {
  title?: string | undefined;
  lessonType?: SyllabusLessonType | undefined;
  content?: string | null | undefined;
  videoUrl?: string | null | undefined;
  fileKey?: string | null | undefined;
  fileName?: string | null | undefined;
  quiz?: QuizInput | null | undefined;
  assignment?: AssignmentInput | null | undefined;
}

export interface ReorderLayout {
  modules: Array<{ moduleId: string; lessonIds: string[] }>;
}

const SAFE_ID = /^[A-Za-z0-9_-]{1,40}$/;

function uniqueId(preferred: string | undefined, prefix: string, used: Set<string>, counter: number): string {
  if (preferred && SAFE_ID.test(preferred) && !used.has(preferred)) {
    used.add(preferred);
    return preferred;
  }
  let n = counter;
  while (used.has(`${prefix}${n}`)) n += 1;
  const id = `${prefix}${n}`;
  used.add(id);
  return id;
}

export function normalizeQuiz(input: QuizInput): QuizConfig {
  if (input.questions.length > MAX_QUIZ_QUESTIONS) {
    throw new AppError(`Kuis maksimal ${MAX_QUIZ_QUESTIONS} soal`, 400);
  }

  const usedQuestionIds = new Set<string>();
  const questions: QuizQuestion[] = input.questions.map((question, qi) => {
    const text = question.text.trim();
    if (!text) throw new AppError(`Soal nomor ${qi + 1} tidak boleh kosong`, 400);
    if (question.options.length < 2) throw new AppError(`Soal nomor ${qi + 1} minimal punya 2 pilihan jawaban`, 400);
    if (question.options.length > MAX_QUIZ_OPTIONS) throw new AppError(`Soal nomor ${qi + 1} maksimal ${MAX_QUIZ_OPTIONS} pilihan jawaban`, 400);
    if (!question.options.some((option) => option.correct)) {
      throw new AppError(`Soal nomor ${qi + 1} harus punya minimal 1 jawaban benar`, 400);
    }

    const usedOptionIds = new Set<string>();
    const options: QuizOption[] = question.options.map((option, oi) => {
      const optionText = option.text.trim();
      if (!optionText) throw new AppError(`Pilihan jawaban ${oi + 1} pada soal nomor ${qi + 1} tidak boleh kosong`, 400);
      return { id: uniqueId(option.id, 'o', usedOptionIds, oi + 1), text: optionText, correct: option.correct };
    });

    return {
      id: uniqueId(question.id, 'q', usedQuestionIds, qi + 1),
      text,
      options,
      explanation: question.explanation?.trim() ? question.explanation.trim() : null,
    };
  });

  return { passingScore: input.passingScore ?? DEFAULT_PASSING_SCORE, questions };
}

export function normalizeAssignment(input: AssignmentInput): AssignmentConfig {
  const types = input.submissionTypes && input.submissionTypes.length > 0 ? [...new Set(input.submissionTypes)] : [...SUBMISSION_TYPES];
  return { maxScore: input.maxScore ?? DEFAULT_MAX_SCORE, submissionTypes: types };
}

export class SyllabusBuilderUseCase {
  constructor(
    private store: CurriculumStore,
    private content: ContentGateway,
    private files: FileStoragePort
  ) {}

  async getSyllabus(tenantId: string, courseId: string) {
    const { course, syllabus } = await this.load(tenantId, courseId);
    return { courseId: course.id, learningType: course.learningType, syllabus };
  }

  async addModule(tenantId: string, courseId: string, title: string) {
    const { course, syllabus } = await this.load(tenantId, courseId);
    const order = syllabus.modules.reduce((max, module) => Math.max(max, module.order), -1) + 1;
    const created = await this.content.createModule(course.strapiCourseId, { title: title.trim(), order });
    return { id: created.id, title: title.trim(), order, lessons: [] };
  }

  async renameModule(tenantId: string, courseId: string, moduleId: string, title: string) {
    const { syllabus } = await this.load(tenantId, courseId);
    this.requireModule(syllabus, moduleId);
    await this.content.updateModule(moduleId, { title: title.trim() });
    return { id: moduleId, title: title.trim() };
  }

  async removeModule(tenantId: string, courseId: string, moduleId: string) {
    const { course, syllabus } = await this.load(tenantId, courseId);
    const module = this.requireModule(syllabus, moduleId);
    const lessonIds = module.lessons.map((lesson) => lesson.id);

    await this.assertLessonsRemovable(course, lessonIds, `Bab "${module.title}"`);

    for (const lessonId of lessonIds) {
      await this.content.deleteLesson(lessonId);
    }
    await this.content.deleteModule(moduleId);
    await this.syncTotal(course);
    return { removedLessons: lessonIds.length };
  }

  async addLesson(tenantId: string, courseId: string, moduleId: string, input: LessonInput & { title: string }) {
    const { course, syllabus } = await this.load(tenantId, courseId);
    const module = this.requireModule(syllabus, moduleId);

    const lessonType = input.lessonType ?? 'text';
    const write = await this.buildWrite(tenantId, { ...input, lessonType }, true);
    const order = module.lessons.reduce((max, lesson) => Math.max(max, lesson.order), -1) + 1;

    const created = await this.content.createLesson(moduleId, { ...write, title: input.title.trim(), order }, tenantId);
    await this.syncTotal(course);
    return { id: created.id, moduleId, order, title: input.title.trim(), lessonType };
  }

  async getLesson(tenantId: string, courseId: string, lessonId: string) {
    const { syllabus } = await this.load(tenantId, courseId);
    const located = this.requireLesson(syllabus, lessonId);

    const lesson = await this.content.getLesson(lessonId);
    if (!lesson) throw new AppError('Lesson tidak ditemukan di layanan konten', 404);
    return { ...lesson, moduleId: located.moduleId, moduleTitle: located.moduleTitle };
  }

  async updateLesson(tenantId: string, courseId: string, lessonId: string, input: LessonInput) {
    const { course, syllabus } = await this.load(tenantId, courseId);
    const located = this.requireLesson(syllabus, lessonId);

    if (input.lessonType !== undefined && input.lessonType !== located.lessonType) {
      if (await this.store.hasLearnerActivity(course.id, [lessonId])) {
        throw new AppError('Tipe lesson tidak bisa diubah karena sudah ada murid yang mengerjakannya', 409);
      }
    }

    const write = await this.buildWrite(tenantId, input, false);
    await this.content.updateLesson(lessonId, write);
    return this.content.getLesson(lessonId);
  }

  async removeLesson(tenantId: string, courseId: string, lessonId: string) {
    const { course, syllabus } = await this.load(tenantId, courseId);
    const located = this.requireLesson(syllabus, lessonId);

    await this.assertLessonsRemovable(course, [lessonId], `Lesson "${located.title}"`);
    await this.content.deleteLesson(lessonId);
    await this.syncTotal(course);
  }

  async reorder(tenantId: string, courseId: string, layout: ReorderLayout) {
    const { course, syllabus } = await this.load(tenantId, courseId);

    const currentModuleIds = syllabus.modules.map((module) => module.id);
    const requestedModuleIds = layout.modules.map((entry) => entry.moduleId);
    this.assertSameSet(currentModuleIds, requestedModuleIds, 'bab');

    const currentLessons = new Map(
      syllabus.modules.flatMap((module) => module.lessons.map((lesson) => [lesson.id, { moduleId: module.id, order: lesson.order }] as const))
    );
    const requestedLessonIds = layout.modules.flatMap((entry) => entry.lessonIds);
    this.assertSameSet([...currentLessons.keys()], requestedLessonIds, 'lesson');

    const currentModuleOrder = new Map(syllabus.modules.map((module) => [module.id, module.order] as const));

    for (const [moduleIndex, entry] of layout.modules.entries()) {
      if (currentModuleOrder.get(entry.moduleId) !== moduleIndex) {
        await this.content.updateModule(entry.moduleId, { order: moduleIndex });
      }
      for (const [lessonIndex, lessonId] of entry.lessonIds.entries()) {
        const before = currentLessons.get(lessonId);
        if (!before) continue;
        const moved = before.moduleId !== entry.moduleId;
        if (moved || before.order !== lessonIndex) {
          await this.content.updateLesson(lessonId, { order: lessonIndex, ...(moved ? { moduleId: entry.moduleId } : {}) });
        }
      }
    }

    const refreshed = await this.load(tenantId, courseId);
    return { courseId: course.id, syllabus: refreshed.syllabus };
  }

  private async load(tenantId: string, courseId: string): Promise<{ course: CurriculumCourse; syllabus: CourseSyllabus }> {
    const course = await findCourseInTenant(this.store, tenantId, courseId);
    const lookup = await lookupSyllabus(this.content, tenantId, course.strapiCourseId);

    switch (lookup.status) {
      case 'available':
        return { course, syllabus: lookup.course!.syllabus };
      case 'unavailable':
        throw new AppError('Layanan konten (Strapi) sedang tidak tersedia. Coba lagi sebentar lagi', 503);
      case 'tenant_mismatch':
        throw new AppError('Konten course ini terdaftar untuk tenant lain', 409);
      default:
        throw new AppError('Konten course tidak ditemukan di layanan konten', 404);
    }
  }

  private requireModule(syllabus: CourseSyllabus, moduleId: string) {
    const module = syllabus.modules.find((candidate) => candidate.id === moduleId);
    if (!module) throw new AppError('Bab tidak ditemukan di course ini', 404);
    return module;
  }

  private requireLesson(syllabus: CourseSyllabus, lessonId: string) {
    for (const module of syllabus.modules) {
      const lesson = module.lessons.find((candidate) => candidate.id === lessonId);
      if (lesson) return { ...lesson, moduleId: module.id, moduleTitle: module.title };
    }
    throw new AppError('Lesson tidak ditemukan di course ini', 404);
  }

  private assertSameSet(current: string[], requested: string[], label: string): void {
    const requestedSet = new Set(requested);
    if (requestedSet.size !== requested.length) {
      throw new AppError(`Ada ${label} yang muncul lebih dari sekali di urutan baru`, 400);
    }
    const currentSet = new Set(current);
    if (requested.some((id) => !currentSet.has(id))) {
      throw new AppError(`Urutan baru memuat ${label} yang tidak ada di course ini`, 400);
    }
    if (current.some((id) => !requestedSet.has(id))) {
      throw new AppError(`Urutan baru harus memuat semua ${label} (ada yang terlewat)`, 400);
    }
  }

  private async assertLessonsRemovable(course: CurriculumCourse, lessonIds: string[], label: string): Promise<void> {
    if (lessonIds.length === 0) return;

    if (await this.store.hasLearnerActivity(course.id, lessonIds)) {
      throw new AppError(`${label} tidak bisa dihapus karena sudah ada murid yang mengerjakannya`, 409);
    }
    const referenced = allReferencedLessonIds(course.gradingRules);
    if (lessonIds.some((id) => referenced.has(id))) {
      throw new AppError(`${label} dipakai di aturan penilaian. Ubah aturan penilaian dulu`, 409);
    }
  }

  private async syncTotal(course: CurriculumCourse): Promise<void> {
    try {
      const lookup = await lookupSyllabus(this.content, course.tenantId, course.strapiCourseId);
      if (lookup.course) await this.store.setTotalLessons(course.id, lookup.course.syllabus.totalLessons);
    } catch {
    }
  }

  private async buildWrite(tenantId: string, input: LessonInput, creating: boolean): Promise<LessonWrite> {
    const write: LessonWrite = {};

    if (input.title !== undefined) write.title = input.title.trim();
    if (input.lessonType !== undefined) {
      if (!(SYLLABUS_LESSON_TYPES as readonly string[]).includes(input.lessonType)) {
        throw new AppError(`lessonType harus salah satu dari: ${SYLLABUS_LESSON_TYPES.join(', ')}`, 400);
      }
      write.lessonType = input.lessonType;
    }
    if (input.content !== undefined) write.content = sanitizeRichTextOrNull(input.content);

    if (input.videoUrl !== undefined) {
      if (input.videoUrl !== null && !isHttpUrl(input.videoUrl)) {
        throw new AppError('videoUrl harus berupa URL http/https yang valid', 400);
      }
      write.videoUrl = input.videoUrl;
    }

    if (input.fileKey !== undefined) {
      if (input.fileKey === null) {
        write.fileUrl = null;
        write.fileName = null;
      } else {
        if (!isValidStorageKey('materials', input.fileKey) || !(await this.files.exists(tenantId, 'materials', input.fileKey))) {
          throw new AppError('File materi tidak ditemukan. Upload ulang file-nya', 400);
        }
        write.fileUrl = `/api/tenants/${tenantId}/files/materials/${input.fileKey}`;
        write.fileName = input.fileName?.trim() || input.fileKey;
      }
    }

    const type = input.lessonType;
    if (input.quiz !== undefined) {
      write.quiz = input.quiz === null ? null : normalizeQuiz(input.quiz);
    } else if (creating && type === 'quiz') {
      write.quiz = { passingScore: DEFAULT_PASSING_SCORE, questions: [] };
    }

    if (input.assignment !== undefined) {
      write.assignment = input.assignment === null ? null : normalizeAssignment(input.assignment);
    } else if (creating && type === 'assignment') {
      write.assignment = normalizeAssignment({});
    }

    return write;
  }
}
