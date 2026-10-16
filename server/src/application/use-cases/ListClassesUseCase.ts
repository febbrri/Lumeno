import { ClassRepository } from '@/infrastructure/repositories/ClassRepository';
import type { ClassListItem, ClassStatus } from '@/domain/classes';

export interface ListClassesInput {
  tenantId: string;
  status?: ClassStatus | undefined;
  courseId?: string | undefined;
  search?: string | undefined;
  page?: number | undefined;
  limit?: number | undefined;
}

export interface ListClassesResult {
  items: ClassListItem[];
  counts: { all: number; active: number; completed: number };
  pagination: { currentPage: number; totalPages: number; totalItems: number; limit: number };
}

const MAX_LIMIT = 100;
const DEFAULT_LIMIT = 20;

export class ListClassesUseCase {
  constructor(private classRepository: ClassRepository) {}

  async execute(input: ListClassesInput): Promise<ListClassesResult> {
    const page = input.page && input.page > 0 ? Math.floor(input.page) : 1;
    const limit = input.limit && input.limit > 0 ? Math.min(Math.floor(input.limit), MAX_LIMIT) : DEFAULT_LIMIT;

    const [{ items, totalItems }, byStatus] = await Promise.all([
      this.classRepository.list({
        tenantId: input.tenantId,
        status: input.status,
        courseId: input.courseId,
        search: input.search,
        page,
        limit,
      }),
      this.classRepository.countByStatus(input.tenantId),
    ]);

    return {
      items,
      counts: { all: byStatus.active + byStatus.completed, active: byStatus.active, completed: byStatus.completed },
      pagination: { currentPage: page, totalPages: Math.max(1, Math.ceil(totalItems / limit)), totalItems, limit },
    };
  }
}
