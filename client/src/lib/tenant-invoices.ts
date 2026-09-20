import { fetchApi } from '@/lib/api';
import type { InvoiceStatus } from '@/components/ui/Invoice';

export interface TenantInvoice {
  id: string;
  invoiceNumber: string;
  amount: number;
  status: InvoiceStatus;
  issuedAt: string | null;
  dueDate: string;
  paidAt: string | null;
}

// The API has pagination but no ordering contract. Read every page before
// choosing the latest invoice or checking for an outstanding payment.
export async function getTenantInvoices(tenantId: string, signal?: AbortSignal): Promise<TenantInvoice[]> {
  const items: TenantInvoice[] = [];
  let page = 1;
  let totalPages = 1;
  do {
    const query = new URLSearchParams({ tenantId, page: String(page), limit: '100' });
    const response = await fetchApi(`/invoices?${query}`, { signal });
    items.push(...response.data.items);
    totalPages = response.data.pagination.totalPages;
    page++;
  } while (page <= totalPages);
  const issuedAt = (invoice: TenantInvoice) => Date.parse(invoice.issuedAt ?? '') || 0;
  return items.sort((a, b) => issuedAt(b) - issuedAt(a) || b.id.localeCompare(a.id));
}

export function hasOutstandingInvoice(invoices: TenantInvoice[]) {
  return invoices.some((invoice) => invoice.status === 'unpaid' || invoice.status === 'overdue');
}

// Overdue is still unpaid. Canceled invoices are not collectible payments.
export function paymentStatus(status: string): 'unpaid' | 'paid' | null {
  if (status === 'paid') return 'paid';
  if (status === 'unpaid' || status === 'overdue') return 'unpaid';
  return null;
}

export function formatPaymentDate(value: string | null) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString('id-ID', {
    day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Jakarta',
  });
}

export async function markTenantInvoicePaid(invoice: TenantInvoice) {
  if (paymentStatus(invoice.status) !== 'unpaid') throw new Error('Hanya tagihan unpaid yang dapat ditandai paid.');
  return fetchApi(`/invoices/${encodeURIComponent(invoice.id)}/mark-paid`, { method: 'PATCH' });
}
