import { ActivityLogRepository } from '@/infrastructure/repositories/ActivityLogRepository';
import type { ActivityLog, ActivityStatus } from '@/domain/activityLogs';
import type { UserRole } from '@/domain/users';

export interface ListActivityLogsInput {
  tenantId?: string | undefined;
  userId?: string | undefined;
  role?: UserRole | undefined;
  status?: ActivityStatus | undefined;
  page?: number | undefined;
  limit?: number | undefined;
}

export interface ListActivityLogsResult {
  items: ActivityLog[];
  pagination: { currentPage: number; totalPages: number; totalItems: number; limit: number };
}

const MAX_LIMIT = 100;
const DEFAULT_LIMIT = 20;

export class ListActivityLogsUseCase {
  constructor(private activityLogRepository: ActivityLogRepository) {}

  async execute(input: ListActivityLogsInput): Promise<ListActivityLogsResult> {
    const page = input.page && input.page > 0 ? Math.floor(input.page) : 1;
    const limit = input.limit && input.limit > 0 ? Math.min(Math.floor(input.limit), MAX_LIMIT) : DEFAULT_LIMIT;

    const { items, totalItems } = await this.activityLogRepository.list({
      tenantId: input.tenantId,
      userId: input.userId,
      role: input.role,
      status: input.status,
      page,
      limit,
    });

    return {
      items,
      pagination: { currentPage: page, totalPages: Math.max(1, Math.ceil(totalItems / limit)), totalItems, limit },
    };
  }
}
