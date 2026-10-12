import { InvoiceRepository } from '@/infrastructure/repositories/InvoiceRepository';
import type { InvoiceListItem, InvoiceStatus, InvoiceWithTenant } from '@/domain/invoices';

export interface ListInvoicesInput {
  tenantId?: string | undefined;
  status?: InvoiceStatus | undefined;
  page?: number | undefined;
  limit?: number | undefined;
}

export interface ListInvoicesResult {
  items: InvoiceListItem[];
  pagination: { currentPage: number; totalPages: number; totalItems: number; limit: number };
}

interface InvoiceLister {
  list(params: {
    tenantId?: string | undefined;
    status?: InvoiceStatus | undefined;
    page: number;
    limit: number;
  }): Promise<{ items: InvoiceWithTenant[]; totalItems: number }>;
}

const MAX_LIMIT = 100;
const DEFAULT_LIMIT = 20;

function isPastDue(invoice: InvoiceWithTenant, now: Date): boolean {
  if (invoice.status === 'overdue') return true;
  return invoice.status === 'unpaid' && invoice.dueDate.getTime() < now.getTime();
}

export class ListInvoicesUseCase {
  constructor(
    private invoiceRepository: InvoiceRepository | InvoiceLister,
    private now: () => Date = () => new Date()
  ) {}

  async execute(input: ListInvoicesInput): Promise<ListInvoicesResult> {
    const page = input.page && input.page > 0 ? Math.floor(input.page) : 1;
    const limit = input.limit && input.limit > 0 ? Math.min(Math.floor(input.limit), MAX_LIMIT) : DEFAULT_LIMIT;

    const { items, totalItems } = await this.invoiceRepository.list({
      tenantId: input.tenantId,
      status: input.status,
      page,
      limit,
    });

    const referenceTime = this.now();

    return {
      items: items.map((invoice) => ({ ...invoice, isOverdue: isPastDue(invoice, referenceTime) })),
      pagination: { currentPage: page, totalPages: Math.max(1, Math.ceil(totalItems / limit)), totalItems, limit },
    };
  }
}
