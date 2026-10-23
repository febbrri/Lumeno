import { AppError } from '@/domain/errors';
import type { QuizConfig } from '@/domain/contentAuthoring';
import type { CourseSyllabus } from '@/domain/courseContent';
import type { LearningType } from '@/domain/courses';

export const STUCK_DAYS = 7;
export const PROGRESS_STATUS_VALUES = ['in_progress', 'completed'] as const;
export type ProgressStatus = (typeof PROGRESS_STATUS_VALUES)[number];

export type LessonState = 'completed' | 'in_progress' | 'available' | 'locked';

export const ASSESSMENT_LESSON_TYPES = ['quiz', 'assignment'] as const;

export function isAssessmentType(lessonType: string | null): lessonType is 'quiz' | 'assignment' {
  return lessonType === 'quiz' || lessonType === 'assignment';
}

export interface FlatLesson {
  id: string;
  title: string;
  lessonType: string | null;
  moduleId: string;
  moduleTitle: string;
  position: number;
}

export function flattenSyllabus(syllabus: CourseSyllabus): FlatLesson[] {
  const flat: FlatLesson[] = [];
  for (const module of syllabus.modules) {
    for (const lesson of module.lessons) {
      flat.push({
        id: lesson.id,
        title: lesson.title,
        lessonType: lesson.lessonType,
        moduleId: module.id,
        moduleTitle: module.title,
        position: flat.length,
      });
    }
  }
  return flat;
}

export function computeLessonStates(
  lessons: readonly FlatLesson[],
  progress: ReadonlyMap<string, ProgressStatus>,
  learningType: LearningType
): Map<string, LessonState> {
  const states = new Map<string, LessonState>();
  let everythingBeforeCompleted = true;

  for (const lesson of lessons) {
    const progressStatus = progress.get(lesson.id);
    if (progressStatus === 'completed') {
      states.set(lesson.id, 'completed');
      continue;
    }

    const locked = learningType === 'sequential' && !everythingBeforeCompleted;
    if (locked) {
      states.set(lesson.id, 'locked');
    } else {
      states.set(lesson.id, progressStatus === 'in_progress' ? 'in_progress' : 'available');
    }
    everythingBeforeCompleted = false;
  }
  return states;
}

export function findResumeLesson(lessons: readonly FlatLesson[], states: ReadonlyMap<string, LessonState>): FlatLesson | null {
  return lessons.find((lesson) => {
    const state = states.get(lesson.id);
    return state === 'in_progress' || state === 'available';
  }) ?? null;
}

export function neighbours(lessons: readonly FlatLesson[], lessonId: string): { previousId: string | null; nextId: string | null } {
  const index = lessons.findIndex((lesson) => lesson.id === lessonId);
  if (index === -1) return { previousId: null, nextId: null };
  return { previousId: lessons[index - 1]?.id ?? null, nextId: lessons[index + 1]?.id ?? null };
}

export function percentOf(score: number, maxScore: number): number {
  if (maxScore <= 0) return 0;
  return Math.round((score / maxScore) * 10000) / 100;
}

export interface QuizAnswerInput {
  questionId: string;
  optionIds: string[];
}

export interface QuizQuestionResult {
  questionId: string;
  correct: boolean;
  selectedOptionIds: string[];
  correctOptionIds: string[];
  explanation: string | null;
}

export interface QuizOutcome {
  score: number;
  correctCount: number;
  total: number;
  passingScore: number;
  passed: boolean;
  results: QuizQuestionResult[];
}

export function gradeQuiz(quiz: QuizConfig, answers: readonly QuizAnswerInput[]): QuizOutcome {
  const byQuestion = new Map<string, QuizAnswerInput>();
  const questionIds = new Set(quiz.questions.map((question) => question.id));

  for (const answer of answers) {
    if (!questionIds.has(answer.questionId)) {
      throw new AppError(`Soal "${answer.questionId}" tidak ada di kuis ini`, 400);
    }
    if (byQuestion.has(answer.questionId)) {
      throw new AppError(`Soal "${answer.questionId}" dijawab lebih dari sekali`, 400);
    }
    byQuestion.set(answer.questionId, answer);
  }

  const results: QuizQuestionResult[] = quiz.questions.map((question) => {
    const optionIds = new Set(question.options.map((option) => option.id));
    const selected = [...new Set(byQuestion.get(question.id)?.optionIds ?? [])];
    for (const optionId of selected) {
      if (!optionIds.has(optionId)) {
        throw new AppError(`Pilihan "${optionId}" tidak ada pada soal "${question.id}"`, 400);
      }
    }

    const correctOptionIds = question.options.filter((option) => option.correct).map((option) => option.id);
    const correct =
      selected.length === correctOptionIds.length && correctOptionIds.every((optionId) => selected.includes(optionId));

    return { questionId: question.id, correct, selectedOptionIds: selected, correctOptionIds, explanation: question.explanation };
  });

  const total = quiz.questions.length;
  const correctCount = results.filter((result) => result.correct).length;
  const score = total === 0 ? 0 : Math.round((correctCount / total) * 10000) / 100;
  return { score, correctCount, total, passingScore: quiz.passingScore, passed: total > 0 && score >= quiz.passingScore, results };
}
