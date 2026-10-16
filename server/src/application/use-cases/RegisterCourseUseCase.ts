import { AppError } from '@/domain/errors';
import { QUOTA_FEATURE_CODES } from '@/domain/quotas';
import { CourseRepository } from '@/infrastructure/repositories/CourseRepository';
import { EntitlementService } from '@/application/services/EntitlementService';
import type { Course, LearningType } from '@/domain/courses';
import type { CourseContentProvider } from '@/domain/courseContent';

export interface RegisterCourseInput {
  tenantId: string;
  strapiCourseId: string;
  learningType?: LearningType | undefined;
}

export class RegisterCourseUseCase {
  constructor(
    private courseRepository: CourseRepository,
    private entitlementService: EntitlementService,
    private contentProvider: CourseContentProvider
  ) {}

  async execute(input: RegisterCourseInput): Promise<Course> {
    const content = await this.contentProvider.getCourse(input.strapiCourseId);
    if (!content || content.tenantId !== input.tenantId) {
      throw new AppError('Course tidak ditemukan di katalog konten tenant ini (atau belum dipublikasikan)', 404);
    }

    const existing = await this.courseRepository.findByTenantAndStrapiId(input.tenantId, input.strapiCourseId);
    if (existing) {
      throw new AppError('Course ini sudah terdaftar di tenant Anda', 409);
    }

    const currentCount = await this.courseRepository.countByTenant(input.tenantId);
    await this.entitlementService.assertWithinQuota(
      input.tenantId,
      QUOTA_FEATURE_CODES.MAX_COURSES,
      currentCount + 1,
      'course (MAX_COURSES)'
    );

    return this.courseRepository.create({
      tenantId: input.tenantId,
      strapiCourseId: input.strapiCourseId,
      name: content.name,
      learningType: input.learningType,
    });
  }
}
