import { EnrollmentRepository } from '@/infrastructure/repositories/EnrollmentRepository';
import { EntitlementService } from '@/application/services/EntitlementService';
import { QUOTA_FEATURE_CODES } from '@/domain/quotas';
import type { CreateEnrollmentInput, Enrollment } from '@/domain/enrollments';

export class CreateEnrollmentUseCase {
  constructor(
    private enrollmentRepository: EnrollmentRepository,
    private entitlementService: EntitlementService
  ) {}

  async execute(input: CreateEnrollmentInput): Promise<Enrollment> {
    const currentActive = await this.enrollmentRepository.countActiveByTenant(input.tenantId);

    await this.entitlementService.assertWithinQuota(
      input.tenantId,
      QUOTA_FEATURE_CODES.MAX_ACTIVE_STUDENTS,
      currentActive + 1,
      'siswa aktif (MAX_ACTIVE_STUDENTS)'
    );

    return this.enrollmentRepository.create(input);
  }
}
