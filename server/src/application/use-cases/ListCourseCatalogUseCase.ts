import { CourseRepository } from '@/infrastructure/repositories/CourseRepository';
import type { ContentCourse, CourseContentProvider } from '@/domain/courseContent';

export interface CatalogItem extends ContentCourse {
  registered: boolean;
}

export interface ListCourseCatalogInput {
  tenantId: string;
  page?: number | undefined;
  limit?: number | undefined;
}

export interface ListCourseCatalogResult {
  items: CatalogItem[];
  pagination: { currentPage: number; totalPages: number; totalItems: number; limit: number };
}

const MAX_LIMIT = 100;
const DEFAULT_LIMIT = 20;

export class ListCourseCatalogUseCase {
  constructor(
    private courseRepository: CourseRepository,
    private contentProvider: CourseContentProvider
  ) {}

  async execute(input: ListCourseCatalogInput): Promise<ListCourseCatalogResult> {
    const page = input.page && input.page > 0 ? Math.floor(input.page) : 1;
    const limit = input.limit && input.limit > 0 ? Math.min(Math.floor(input.limit), MAX_LIMIT) : DEFAULT_LIMIT;

    const catalog = await this.contentProvider.listCourses({ tenantId: input.tenantId, page, pageSize: limit });
    const own = catalog.items.filter((course) => course.tenantId === input.tenantId);
    const registered = await this.courseRepository.findRegisteredStrapiIds(
      input.tenantId,
      own.map((course) => course.id)
    );

    return {
      items: own.map((course) => ({ ...course, registered: registered.has(course.id) })),
      pagination: { currentPage: page, totalPages: Math.max(1, Math.ceil(catalog.total / limit)), totalItems: catalog.total, limit },
    };
  }
}
