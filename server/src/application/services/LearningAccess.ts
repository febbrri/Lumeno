import { AppError } from '@/domain/errors';
import { lookupSyllabus } from '@/application/services/CourseContentAccess';
import { isGradingPreset } from '@/domain/grading';
import type { GradingPreset } from '@/domain/grading';
import type { ContentCourseWithSyllabus, CourseContentProvider } from '@/domain/courseContent';
import type { EnrollmentContext, LearningContextStore, TeacherScope } from '@/domain/learningPorts';
import type { UserRole } from '@/types/auth';

export interface Actor {
  id: string;
  role: UserRole;
  name?: string | undefined;
}

export function teacherScopeFor(actor: Actor): TeacherScope {
  return { teacherId: actor.role === 'teacher' ? actor.id : null };
}

export function isMentorOf(context: EnrollmentContext, teacherId: string): boolean {
  return context.mentorId === teacherId || context.classMentorIds.includes(teacherId);
}

export interface AccessOptions {
  write?: boolean;
}

export async function requireEnrollmentAccess(
  store: LearningContextStore,
  tenantId: string,
  enrollmentId: string,
  actor: Actor,
  options: AccessOptions = {}
): Promise<EnrollmentContext> {
  const context = await store.findEnrollment(tenantId, enrollmentId);
  if (!context || context.tenantId !== tenantId) {
    throw new AppError('Enrollment tidak ditemukan di tenant ini', 404);
  }

  if (options.write && actor.role !== 'student') {
    throw new AppError('Hanya murid yang bersangkutan yang bisa melakukan aksi ini', 403);
  }

  switch (actor.role) {
    case 'student': {
      if (context.studentId !== actor.id) {
        throw new AppError('Enrollment tidak ditemukan di tenant ini', 404);
      }
      if (context.status === 'dropped') {
        throw new AppError('Anda sudah tidak terdaftar pada enrollment ini', 403);
      }
      if (context.courseStatus !== 'published') {
        throw new AppError('Course ini belum dipublikasikan', 403);
      }
      if (options.write && context.status !== 'active') {
        throw new AppError('Enrollment ini sudah selesai, tidak bisa lagi mengubah progres', 409);
      }
      break;
    }
    case 'teacher':
      if (!isMentorOf(context, actor.id)) {
        throw new AppError('Enrollment ini bukan murid atau kelas yang Anda ampu', 403);
      }
      break;
    case 'tenant_admin':
    case 'super_admin':
      break;
    default:
      throw new AppError('Peran Anda tidak memiliki akses ke data pembelajaran murid', 403);
  }

  if (!context.courseId || !context.strapiCourseId) {
    throw new AppError('Enrollment ini belum terhubung ke course', 409);
  }
  return context;
}

export async function loadCourseContent(
  provider: CourseContentProvider,
  tenantId: string,
  context: EnrollmentContext
): Promise<ContentCourseWithSyllabus> {
  const lookup = await lookupSyllabus(provider, tenantId, context.strapiCourseId as string);
  switch (lookup.status) {
    case 'available':
      return lookup.course as ContentCourseWithSyllabus;
    case 'unavailable':
      throw new AppError('Materi belum bisa dimuat karena layanan konten sedang tidak tersedia. Coba lagi sebentar lagi', 503);
    case 'tenant_mismatch':
      throw new AppError('Materi course ini tidak cocok dengan tenant Anda', 409);
    default:
      throw new AppError('Materi course tidak ditemukan di layanan konten', 404);
  }
}

export function resolveGradingStyle(context: EnrollmentContext): GradingPreset | null {
  for (const candidate of [context.enrollmentGradingStyle, context.classGradingStyle, context.courseGradingStyle]) {
    if (isGradingPreset(candidate)) return candidate;
  }
  return null;
}
