import { CourseRepository } from '@/infrastructure/repositories/CourseRepository';
import type { CourseListItem } from '@/domain/courses';

export interface ListTenantCoursesInput {
  tenantId: string;
  search?: string | undefined;
  page?: number | undefined;
  limit?: number | undefined;
}

export interface ListTenantCoursesResult {
  items: CourseListItem[];
  pagination: { currentPage: number; totalPages: number; totalItems: number; limit: number };
}

const MAX_LIMIT = 100;
const DEFAULT_LIMIT = 20;

export class ListTenantCoursesUseCase {
  constructor(private courseRepository: CourseRepository) {}

  async execute(input: ListTenantCoursesInput): Promise<ListTenantCoursesResult> {
    const page = input.page && input.page > 0 ? Math.floor(input.page) : 1;
    const limit = input.limit && input.limit > 0 ? Math.min(Math.floor(input.limit), MAX_LIMIT) : DEFAULT_LIMIT;

    const { items, totalItems } = await this.courseRepository.listByTenant({
      tenantId: input.tenantId,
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
