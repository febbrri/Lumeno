import { AppError } from '@/domain/errors';
import { UserRepository } from '@/infrastructure/repositories/UserRepository';
import { CourseRepository } from '@/infrastructure/repositories/CourseRepository';
import { EnrollmentRepository } from '@/infrastructure/repositories/EnrollmentRepository';
import { EntitlementService } from '@/application/services/EntitlementService';
import { QUOTA_FEATURE_CODES } from '@/domain/quotas';
import type { Enrollment } from '@/domain/enrollments';

export interface CreateIndividualEnrollmentInput {
  tenantId: string;
  studentId: string;
  courseId: string;
  mentorId: string;
  startDate?: Date | null | undefined;
  endDate?: Date | null | undefined;
}

export class CreateIndividualEnrollmentUseCase {
  constructor(
    private userRepository: UserRepository,
    private courseRepository: CourseRepository,
    private enrollmentRepository: EnrollmentRepository,
    private entitlementService: EntitlementService,
    private now: () => Date = () => new Date()
  ) {}

  async execute(input: CreateIndividualEnrollmentInput): Promise<Enrollment> {
    const student = await this.userRepository.findById(input.studentId);
    if (!student || student.tenantId !== input.tenantId || student.role !== 'student') {
      throw new AppError('Murid tidak ditemukan di tenant ini', 404);
    }
    if (student.status !== 'active') {
      throw new AppError('Akun murid ini nonaktif, aktifkan dulu sebelum didaftarkan', 409);
    }

    const course = await this.courseRepository.findById(input.courseId);
    if (!course || course.tenantId !== input.tenantId) {
      throw new AppError('Course tidak ditemukan di tenant ini', 404);
    }

    const mentor = await this.userRepository.findById(input.mentorId);
    if (!mentor || mentor.tenantId !== input.tenantId || mentor.role !== 'teacher') {
      throw new AppError('Mentor tidak ditemukan di tenant ini', 404);
    }
    if (mentor.status !== 'active') {
      throw new AppError('Akun mentor ini nonaktif dan tidak bisa menerima murid baru', 409);
    }

    const startDate = input.startDate ?? this.now();
    const endDate = input.endDate ?? null;
    if (endDate && endDate.getTime() <= startDate.getTime()) {
      throw new AppError('endDate harus setelah startDate', 400);
    }

    const duplicate = await this.enrollmentRepository.findActiveByStudentAndCourse(
      input.tenantId,
      input.studentId,
      input.courseId
    );
    if (duplicate) {
      throw new AppError('Murid ini sudah punya enrollment aktif di course tersebut', 409);
    }

    const currentActive = await this.enrollmentRepository.countActiveByTenant(input.tenantId);
    await this.entitlementService.assertWithinQuota(
      input.tenantId,
      QUOTA_FEATURE_CODES.MAX_ACTIVE_STUDENTS,
      currentActive + 1,
      'siswa aktif (MAX_ACTIVE_STUDENTS)'
    );

    return this.enrollmentRepository.create({
      tenantId: input.tenantId,
      studentId: input.studentId,
      courseId: input.courseId,
      classId: null,
      mentorId: input.mentorId,
      startDate,
      endDate,
    });
  }
}
