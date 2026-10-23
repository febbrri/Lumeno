import type { CourseContentProvider, ContentCourse } from '@/domain/courseContent';

export const SUBMISSION_TYPES = ['file', 'text', 'url'] as const;
export type SubmissionType = (typeof SUBMISSION_TYPES)[number];

export const DEFAULT_PASSING_SCORE = 70;
export const DEFAULT_MAX_SCORE = 100;
export const MAX_QUIZ_QUESTIONS = 100;
export const MAX_QUIZ_OPTIONS = 10;

export interface QuizOption {
  id: string;
  text: string;
  correct: boolean;
}

export interface QuizQuestion {
  id: string;
  text: string;
  options: QuizOption[];
  explanation: string | null;
}

export interface QuizConfig {
  passingScore: number;
  questions: QuizQuestion[];
}

export interface AssignmentConfig {
  maxScore: number;
  submissionTypes: SubmissionType[];
}

export interface ContentLesson {
  id: string;
  title: string;
  order: number;
  lessonType: string | null;
  content: string | null;
  videoUrl: string | null;
  fileUrl: string | null;
  fileName: string | null;
  quiz: QuizConfig | null;
  assignment: AssignmentConfig | null;
}

export interface LessonWrite {
  title?: string | undefined;
  lessonType?: string | undefined;
  content?: string | null | undefined;
  videoUrl?: string | null | undefined;
  fileUrl?: string | null | undefined;
  fileName?: string | null | undefined;
  quiz?: QuizConfig | null | undefined;
  assignment?: AssignmentConfig | null | undefined;
}

export interface LessonContentReader {
  getLesson(lessonId: string): Promise<ContentLesson | null>;
}

export interface CourseContentAuthoring {
  createCourse(input: { tenantId: string; name: string; description: string | null }): Promise<ContentCourse>;
  updateCourse(courseId: string, patch: { name?: string | undefined; description?: string | null | undefined }): Promise<void>;
  deleteCourse(courseId: string): Promise<void>;
  createModule(courseId: string, input: { title: string; order: number }): Promise<{ id: string }>;
  updateModule(moduleId: string, patch: { title?: string | undefined; order?: number | undefined }): Promise<void>;
  deleteModule(moduleId: string): Promise<void>;
  createLesson(moduleId: string, input: LessonWrite & { title: string; order: number }, tenantId: string): Promise<{ id: string }>;
  updateLesson(lessonId: string, patch: LessonWrite & { order?: number | undefined; moduleId?: string | undefined }): Promise<void>;
  deleteLesson(lessonId: string): Promise<void>;
}

export interface ContentGateway extends CourseContentProvider, LessonContentReader, CourseContentAuthoring {}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const asTrimmed = (value: unknown): string | null => {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
};

export function parseQuizConfig(raw: unknown): QuizConfig | null {
  if (!isRecord(raw) || !Array.isArray(raw.questions)) return null;

  const questions: QuizQuestion[] = [];
  raw.questions.forEach((candidate, qi) => {
    if (!isRecord(candidate) || !Array.isArray(candidate.options)) return;
    const text = asTrimmed(candidate.text);
    if (!text) return;

    const options: QuizOption[] = [];
    candidate.options.forEach((option, oi) => {
      if (!isRecord(option)) return;
      const optionText = asTrimmed(option.text);
      if (!optionText) return;
      options.push({ id: asTrimmed(option.id) ?? `o${oi + 1}`, text: optionText, correct: option.correct === true });
    });
    if (options.length === 0) return;

    questions.push({
      id: asTrimmed(candidate.id) ?? `q${qi + 1}`,
      text,
      options,
      explanation: asTrimmed(candidate.explanation),
    });
  });

  const passing = typeof raw.passingScore === 'number' && Number.isFinite(raw.passingScore) ? raw.passingScore : DEFAULT_PASSING_SCORE;
  return { passingScore: Math.min(100, Math.max(0, passing)), questions };
}

export function parseAssignmentConfig(raw: unknown): AssignmentConfig | null {
  if (!isRecord(raw)) return null;
  const max = typeof raw.maxScore === 'number' && Number.isFinite(raw.maxScore) && raw.maxScore > 0 ? raw.maxScore : DEFAULT_MAX_SCORE;
  const types = Array.isArray(raw.submissionTypes)
    ? SUBMISSION_TYPES.filter((type) => (raw.submissionTypes as unknown[]).includes(type))
    : [];
  return { maxScore: max, submissionTypes: types.length > 0 ? [...types] : [...SUBMISSION_TYPES] };
}
