import { percentOf } from '@/domain/learning';
import type { LessonResult } from '@/domain/grading';
import type { SubmissionRecord } from '@/domain/learningPorts';

export interface LessonSubmissionSummary {
  lessonId: string;
  kind: 'quiz' | 'assignment';
  attempts: number;
  latest: SubmissionRecord;
  bestPercent: number | null;
}

export function percentOfSubmission(submission: SubmissionRecord): number | null {
  if (submission.status !== 'graded' || submission.score === null) return null;
  const max = submission.maxScore ?? 100;
  return percentOf(submission.score, max);
}

export function summarizeSubmissions(submissions: readonly SubmissionRecord[]): Map<string, LessonSubmissionSummary> {
  const byLesson = new Map<string, LessonSubmissionSummary>();

  for (const submission of submissions) {
    const percent = percentOfSubmission(submission);
    const existing = byLesson.get(submission.lessonId);

    if (!existing) {
      byLesson.set(submission.lessonId, {
        lessonId: submission.lessonId,
        kind: submission.kind,
        attempts: 1,
        latest: submission,
        bestPercent: percent,
      });
      continue;
    }

    existing.attempts += 1;
    if (submission.attempt > existing.latest.attempt) existing.latest = submission;
    if (percent !== null && (existing.bestPercent === null || percent > existing.bestPercent)) {
      existing.bestPercent = percent;
    }
  }
  return byLesson;
}

export function toLessonResults(
  summaries: ReadonlyMap<string, LessonSubmissionSummary>,
  titles: ReadonlyMap<string, string>
): Map<string, LessonResult> {
  const results = new Map<string, LessonResult>();
  for (const [lessonId, summary] of summaries) {
    results.set(lessonId, { lessonId, title: titles.get(lessonId) ?? lessonId, percent: summary.bestPercent });
  }
  return results;
}
