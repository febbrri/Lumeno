import { TenantRepository } from '@/infrastructure/repositories/TenantRepository';
import type { TenantListItem, TenantStatus } from '@/domain/tenants';

export interface ListTenantsInput {
  page?: number | undefined;
  limit?: number | undefined;
  search?: string | undefined;
  status?: TenantStatus | undefined;
  sort?: 'name_asc' | 'name_desc' | 'created_asc' | 'created_desc' | undefined;
}

export interface ListTenantsResult {
  items: TenantListItem[];
  pagination: {
    currentPage: number;
    totalPages: number;
    totalItems: number;
    limit: number;
  };
}

const MAX_LIMIT = 100;
const DEFAULT_LIMIT = 20;

export class ListTenantsUseCase {
  constructor(private tenantRepository: TenantRepository) {}

  async execute(input: ListTenantsInput): Promise<ListTenantsResult> {
    const page = input.page && input.page > 0 ? Math.floor(input.page) : 1;
    const limit = input.limit && input.limit > 0 ? Math.min(Math.floor(input.limit), MAX_LIMIT) : DEFAULT_LIMIT;

    const { items, totalItems } = await this.tenantRepository.listWithPlan({
      page,
      limit,
      search: input.search,
      status: input.status,
      sort: input.sort,
    });

    return {
      items,
      pagination: {
        currentPage: page,
        totalPages: Math.max(1, Math.ceil(totalItems / limit)),
        totalItems,
        limit,
      },
    };
  }
}
