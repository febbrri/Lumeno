import { sql } from 'drizzle-orm';
import type { SQL } from 'drizzle-orm';
import type { TeacherScope } from '@/domain/learningPorts';

export function enrollmentScopeSql(scope: TeacherScope): SQL | undefined {
  if (scope.teacherId === null) return undefined;
  const teacherId = scope.teacherId;
  return sql`(
    enrollments.mentor_id = ${teacherId}
    or exists (select 1 from class_mentors cm where cm.class_id = enrollments.class_id and cm.mentor_id = ${teacherId})
    or exists (select 1 from classes kc where kc.id = enrollments.class_id and kc.teacher_id = ${teacherId})
  )`;
}

export function classScopeSql(scope: TeacherScope): SQL | undefined {
  if (scope.teacherId === null) return undefined;
  const teacherId = scope.teacherId;
  return sql`(
    classes.teacher_id = ${teacherId}
    or exists (select 1 from class_mentors cm where cm.class_id = classes.id and cm.mentor_id = ${teacherId})
  )`;
}

export function toDate(value: unknown): Date | null {
  if (value === null || value === undefined) return null;
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
  const parsed = new Date(String(value));
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function toNumber(value: unknown): number | null {
  if (value === null || value === undefined) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}
