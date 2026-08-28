import { InvoiceRepository } from '@/infrastructure/repositories/InvoiceRepository';
import type { Invoice, InvoiceStatus } from '@/domain/invoices';

export interface ListInvoicesInput {
  tenantId?: string | undefined;
  status?: InvoiceStatus | undefined;
  page?: number | undefined;
  limit?: number | undefined;
}

export interface ListInvoicesResult {
  items: Invoice[];
  pagination: { currentPage: number; totalPages: number; totalItems: number; limit: number };
}

const MAX_LIMIT = 100;
const DEFAULT_LIMIT = 20;

export class ListInvoicesUseCase {
  constructor(private invoiceRepository: InvoiceRepository) {}

  async execute(input: ListInvoicesInput): Promise<ListInvoicesResult> {
    const page = input.page && input.page > 0 ? Math.floor(input.page) : 1;
    const limit = input.limit && input.limit > 0 ? Math.min(Math.floor(input.limit), MAX_LIMIT) : DEFAULT_LIMIT;

    const { items, totalItems } = await this.invoiceRepository.list({
      tenantId: input.tenantId,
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
