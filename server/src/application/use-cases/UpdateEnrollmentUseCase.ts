import { AppError } from '@/domain/errors';
import { QUOTA_FEATURE_CODES } from '@/domain/quotas';
import { assertDateRange } from '@/domain/dateRange';
import { EnrollmentRepository } from '@/infrastructure/repositories/EnrollmentRepository';
import { UserRepository } from '@/infrastructure/repositories/UserRepository';
import { EntitlementService } from '@/application/services/EntitlementService';
import { requireEnrollmentRecord, assertIndividualEnrollment } from '@/application/use-cases/EnrollmentRecordAccess';
import { requireActiveMember, MENTOR_LABELS } from '@/application/services/TenantMemberAccess';
import type { EnrollmentRecord, EnrollmentStatus } from '@/domain/enrollments';

export class UpdateEnrollmentUseCase {
  constructor(
    private enrollmentRepository: EnrollmentRepository,
    private userRepository: UserRepository,
    private entitlementService: EntitlementService
  ) {}

  async updateDates(
    tenantId: string,
    enrollmentId: string,
    changes: { startDate?: Date | null | undefined; endDate?: Date | null | undefined }
  ): Promise<EnrollmentRecord> {
    const record = await requireEnrollmentRecord(this.enrollmentRepository, tenantId, enrollmentId);

    const startDate = changes.startDate !== undefined ? changes.startDate : record.startDate;
    const endDate = changes.endDate !== undefined ? changes.endDate : record.endDate;
    assertDateRange(startDate, endDate);

    await this.enrollmentRepository.updateDates(enrollmentId, changes);
    return requireEnrollmentRecord(this.enrollmentRepository, tenantId, enrollmentId);
  }

  async transferMentor(tenantId: string, enrollmentId: string, mentorId: string): Promise<EnrollmentRecord> {
    const record = await requireEnrollmentRecord(this.enrollmentRepository, tenantId, enrollmentId);
    assertIndividualEnrollment(record);

    if (record.status !== 'active') {
      throw new AppError('Mentor hanya bisa dipindahkan pada enrollment yang masih aktif', 409);
    }
    if (record.mentorId === mentorId) {
      throw new AppError('Mentor tujuan sama dengan mentor saat ini', 409);
    }

    await requireActiveMember(this.userRepository, tenantId, mentorId, 'teacher', MENTOR_LABELS);

    await this.enrollmentRepository.updateMentor(enrollmentId, mentorId);
    return requireEnrollmentRecord(this.enrollmentRepository, tenantId, enrollmentId);
  }

  async updateStatus(tenantId: string, enrollmentId: string, status: EnrollmentStatus): Promise<EnrollmentRecord> {
    const record = await requireEnrollmentRecord(this.enrollmentRepository, tenantId, enrollmentId);
    assertIndividualEnrollment(record);

    if (record.status === status) {
      return record;
    }

    if (status === 'active') {
      await this.assertCanReactivate(tenantId, record);
    }

    await this.enrollmentRepository.updateStatusByIds([enrollmentId], status);
    return requireEnrollmentRecord(this.enrollmentRepository, tenantId, enrollmentId);
  }

  private async assertCanReactivate(tenantId: string, record: EnrollmentRecord): Promise<void> {
    const student = await this.userRepository.findById(record.studentId);
    if (!student || student.tenantId !== tenantId || student.status !== 'active') {
      throw new AppError('Akun murid nonaktif, aktifkan dulu sebelum mengaktifkan enrollment', 409);
    }

    if (record.courseId) {
      const active = await this.enrollmentRepository.findActiveStudentIdsInCourse(tenantId, record.courseId, [record.studentId]);
      if (active.has(record.studentId)) {
        throw new AppError('Murid ini sudah punya enrollment aktif di course tersebut', 409);
      }
    }

    const currentActive = await this.enrollmentRepository.countActiveByTenant(tenantId);
    await this.entitlementService.assertWithinQuota(
      tenantId,
      QUOTA_FEATURE_CODES.MAX_ACTIVE_STUDENTS,
      currentActive + 1,
      'siswa aktif (MAX_ACTIVE_STUDENTS)'
    );
  }
}
