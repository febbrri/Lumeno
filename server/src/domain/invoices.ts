export type InvoiceStatus = 'unpaid' | 'paid' | 'overdue' | 'canceled';

export interface Invoice {
  id: string;
  tenantId: string;
  subscriptionId: string | null;
  invoiceNumber: string;
  amount: number;
  status: InvoiceStatus;
  issuedAt: Date | null;
  dueDate: Date;
  paidAt: Date | null;
}

export interface InvoiceWithTenant extends Invoice {
  tenantName: string | null;
  tenantSlug: string | null;
}

export interface InvoiceListItem extends InvoiceWithTenant {
  isOverdue: boolean;
}

export interface CreateInvoiceInput {
  tenantId: string;
}

export interface ListInvoicesParams {
  tenantId?: string | undefined;
  status?: InvoiceStatus | undefined;
  page: number;
  limit: number;
}
