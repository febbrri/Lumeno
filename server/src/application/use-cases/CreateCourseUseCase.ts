import { AppError } from '@/domain/errors';
import { CourseRepository } from '@/infrastructure/repositories/CourseRepository';
import { EntitlementService } from '@/application/services/EntitlementService';
import { QUOTA_FEATURE_CODES } from '@/domain/quotas';
import type { CreateCourseInput, Course } from '@/domain/courses';

export class CreateCourseUseCase {
  constructor(
    private courseRepository: CourseRepository,
    private entitlementService: EntitlementService
  ) {}

  async execute(input: CreateCourseInput): Promise<Course> {
    const existing = await this.courseRepository.findByTenantAndStrapiId(input.tenantId, input.strapiCourseId);
    if (existing) {
      throw new AppError(`Course dengan strapiCourseId "${input.strapiCourseId}" sudah terdaftar untuk tenant ini`, 409);
    }

    const currentCount = await this.courseRepository.countByTenant(input.tenantId);

    await this.entitlementService.assertWithinQuota(
      input.tenantId,
      QUOTA_FEATURE_CODES.MAX_COURSES,
      currentCount + 1,
      'course (MAX_COURSES)'
    );

    return this.courseRepository.create(input);
  }
}
