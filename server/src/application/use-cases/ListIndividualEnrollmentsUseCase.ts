import { EnrollmentRepository } from '@/infrastructure/repositories/EnrollmentRepository';
import type { EnrollmentListItem, EnrollmentStatus } from '@/domain/enrollments';

export interface ListIndividualEnrollmentsInput {
  tenantId: string;
  status?: EnrollmentStatus | undefined;
  courseId?: string | undefined;
  mentorId?: string | undefined;
  search?: string | undefined;
  page?: number | undefined;
  limit?: number | undefined;
}

export interface ListIndividualEnrollmentsResult {
  items: EnrollmentListItem[];
  pagination: { currentPage: number; totalPages: number; totalItems: number; limit: number };
}

const MAX_LIMIT = 100;
const DEFAULT_LIMIT = 20;

export class ListIndividualEnrollmentsUseCase {
  constructor(private enrollmentRepository: EnrollmentRepository) {}

  async execute(input: ListIndividualEnrollmentsInput): Promise<ListIndividualEnrollmentsResult> {
    const page = input.page && input.page > 0 ? Math.floor(input.page) : 1;
    const limit = input.limit && input.limit > 0 ? Math.min(Math.floor(input.limit), MAX_LIMIT) : DEFAULT_LIMIT;

    const { items, totalItems } = await this.enrollmentRepository.listIndividual({
      tenantId: input.tenantId,
      status: input.status,
      courseId: input.courseId,
      mentorId: input.mentorId,
      search: input.search,
      page,
      limit,
    });

    return {
      items,
      pagination: { currentPage: page, totalPages: Math.max(1, Math.ceil(totalItems / limit)), totalItems, limit },
    };
  }
}
