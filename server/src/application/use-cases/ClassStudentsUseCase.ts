import { AppError } from '@/domain/errors';
import { QUOTA_FEATURE_CODES } from '@/domain/quotas';
import { computeProgress } from '@/domain/courseContent';
import { ClassRepository } from '@/infrastructure/repositories/ClassRepository';
import { CourseRepository } from '@/infrastructure/repositories/CourseRepository';
import { EnrollmentRepository } from '@/infrastructure/repositories/EnrollmentRepository';
import { UserRepository } from '@/infrastructure/repositories/UserRepository';
import { EntitlementService } from '@/application/services/EntitlementService';
import { findClassInTenant } from '@/application/use-cases/ClassAccess';
import { lookupSyllabus, totalLessonsOf } from '@/application/services/CourseContentAccess';
import type { CourseContentProvider, LearningProgress } from '@/domain/courseContent';
import type { BulkEnrollResult, BulkKickResult, BulkSkipReason, ClassStudentRow } from '@/domain/classes';
import type { EnrollmentStatus } from '@/domain/enrollments';

export interface ClassStudentItem extends ClassStudentRow {
  progress: LearningProgress;
}

export interface ListClassStudentsInput {
  tenantId: string;
  classId: string;
  status?: EnrollmentStatus | undefined;
  search?: string | undefined;
  page?: number | undefined;
  limit?: number | undefined;
}

export interface ListClassStudentsResult {
  items: ClassStudentItem[];
  progressAvailable: boolean;
  pagination: { currentPage: number; totalPages: number; totalItems: number; limit: number };
}

const MAX_LIMIT = 100;
const DEFAULT_LIMIT = 20;

export class ClassStudentsUseCase {
  constructor(
    private classRepository: ClassRepository,
    private courseRepository: CourseRepository,
    private enrollmentRepository: EnrollmentRepository,
    private userRepository: UserRepository,
    private entitlementService: EntitlementService,
    private contentProvider: CourseContentProvider,
    private now: () => Date = () => new Date()
  ) {}

  async list(input: ListClassStudentsInput): Promise<ListClassStudentsResult> {
    const found = await findClassInTenant(this.classRepository, input.tenantId, input.classId);

    const page = input.page && input.page > 0 ? Math.floor(input.page) : 1;
    const limit = input.limit && input.limit > 0 ? Math.min(Math.floor(input.limit), MAX_LIMIT) : DEFAULT_LIMIT;

    const { items, totalItems } = await this.enrollmentRepository.listByClass({
      tenantId: input.tenantId,
      classId: input.classId,
      status: input.status,
      search: input.search,
      page,
      limit,
    });

    const totalLessons = await this.totalLessonsForCourse(input.tenantId, found.courseId);

    return {
      items: items.map((row) => ({ ...row, progress: computeProgress(row.completedLessons, totalLessons) })),
      progressAvailable: totalLessons !== null,
      pagination: { currentPage: page, totalPages: Math.max(1, Math.ceil(totalItems / limit)), totalItems, limit },
    };
  }

  async bulkEnroll(tenantId: string, classId: string, studentIds: string[]): Promise<BulkEnrollResult> {
    const found = await findClassInTenant(this.classRepository, tenantId, classId);
    if (found.status !== 'active') {
      throw new AppError('Kelas ini sudah selesai. Aktifkan kembali kelas sebelum menambah murid', 409);
    }

    const ids = [...new Set(studentIds)];
    const users = await this.userRepository.findByIds(ids);
    const byId = new Map(users.map((user) => [user.id, user]));
    const alreadyActive = await this.enrollmentRepository.findActiveStudentIdsInCourse(tenantId, found.courseId, ids);

    const skipped: Array<{ studentId: string; reason: BulkSkipReason }> = [];
    const eligible: string[] = [];

    for (const studentId of ids) {
      const user = byId.get(studentId);
      if (!user || user.tenantId !== tenantId || user.role !== 'student') {
        skipped.push({ studentId, reason: 'not_found' });
      } else if (user.status !== 'active') {
        skipped.push({ studentId, reason: 'inactive' });
      } else if (alreadyActive.has(studentId)) {
        skipped.push({ studentId, reason: 'already_enrolled' });
      } else {
        eligible.push(studentId);
      }
    }

    if (eligible.length === 0) {
      return { enrolled: [], skipped };
    }

    const currentActive = await this.enrollmentRepository.countActiveByTenant(tenantId);
    await this.entitlementService.assertWithinQuota(
      tenantId,
      QUOTA_FEATURE_CODES.MAX_ACTIVE_STUDENTS,
      currentActive + eligible.length,
      'siswa aktif (MAX_ACTIVE_STUDENTS)'
    );

    const startDate = found.startDate ?? this.now();
    const created = await this.enrollmentRepository.createMany(
      eligible.map((studentId) => ({
        tenantId,
        studentId,
        courseId: found.courseId,
        classId,
        mentorId: null,
        startDate,
        endDate: found.endDate,
      }))
    );

    return {
      enrolled: created.map((enrollment) => ({ studentId: enrollment.studentId, enrollmentId: enrollment.id })),
      skipped,
    };
  }

  async bulkKick(tenantId: string, classId: string, studentIds: string[]): Promise<BulkKickResult> {
    await findClassInTenant(this.classRepository, tenantId, classId);

    const ids = [...new Set(studentIds)];
    const active = await this.enrollmentRepository.findActiveByClassAndStudents(tenantId, classId, ids);

    await this.enrollmentRepository.updateStatusByIds(
      active.map((enrollment) => enrollment.id),
      'dropped'
    );

    const kicked = new Set(active.map((enrollment) => enrollment.studentId));
    return {
      kicked: ids.filter((id) => kicked.has(id)),
      notEnrolled: ids.filter((id) => !kicked.has(id)),
    };
  }

  private async totalLessonsForCourse(tenantId: string, courseId: string): Promise<number | null> {
    const course = await this.courseRepository.findById(courseId);
    if (!course || course.tenantId !== tenantId) return null;
    return totalLessonsOf(await lookupSyllabus(this.contentProvider, tenantId, course.strapiCourseId));
  }
}
