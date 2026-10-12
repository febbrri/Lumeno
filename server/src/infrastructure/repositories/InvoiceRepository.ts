import { eq, and, desc, inArray, sql } from 'drizzle-orm';
import { randomUUID } from 'crypto';
import { db } from '@/src/infrastructure/db/index';
import { invoices, subscriptions, tenants } from '@/src/infrastructure/db/schema';
import { AppError } from '@/domain/errors';
import type { SubscriptionRenewal } from '@/domain/billing';
import type { Invoice, InvoiceStatus, InvoiceWithTenant, ListInvoicesParams } from '@/domain/invoices';

type Row = typeof invoices.$inferSelect;

function assertDb() {
  if (!db) {
    throw new Error('Database tidak dikonfigurasi. Set DATABASE_URL untuk menggunakan InvoiceRepository.');
  }
  return db;
}

function toInvoice(row: Row): Invoice {
  return {
    id: row.id,
    tenantId: row.tenantId,
    subscriptionId: row.subscriptionId,
    invoiceNumber: row.invoiceNumber,
    amount: Number(row.amount),
    status: row.status as InvoiceStatus,
    issuedAt: row.issuedAt,
    dueDate: row.dueDate,
    paidAt: row.paidAt,
  };
}

export class InvoiceRepository {
  async findById(id: string): Promise<Invoice | null> {
    const database = assertDb();
    const rows = await database.select().from(invoices).where(eq(invoices.id, id)).limit(1);
    const row = rows[0];
    return row ? toInvoice(row) : null;
  }

  async create(data: {
    tenantId: string;
    subscriptionId: string | null;
    invoiceNumber: string;
    amount: number;
    dueDate: Date;
  }): Promise<Invoice> {
    const database = assertDb();
    const id = randomUUID();

    await database.insert(invoices).values({
      id,
      tenantId: data.tenantId,
      subscriptionId: data.subscriptionId,
      invoiceNumber: data.invoiceNumber,
      amount: data.amount.toFixed(2),
      dueDate: data.dueDate,
    });

    const created = await this.findById(id);
    if (!created) {
      throw new Error('Gagal mengambil data invoice setelah dibuat');
    }
    return created;
  }

  async markPaid(id: string, renewal?: SubscriptionRenewal | null): Promise<Invoice> {
    const database = assertDb();

    await database.transaction(async (tx) => {
      const [result] = await tx
        .update(invoices)
        .set({ status: 'paid', paidAt: new Date() })
        .where(and(eq(invoices.id, id), inArray(invoices.status, ['unpaid', 'overdue'])));

      if (result.affectedRows === 0) {
        throw new AppError('Invoice ini udah berstatus paid atau dibatalkan, gak bisa ditandai lunas', 409);
      }

      if (renewal) {
        await tx
          .update(subscriptions)
          .set({ endDate: renewal.endDate, status: renewal.status })
          .where(eq(subscriptions.id, renewal.subscriptionId));
      }
    });

    const updated = await this.findById(id);
    if (!updated) {
      throw new Error('Invoice tidak ditemukan setelah proses update');
    }
    return updated;
  }

  async list(params: ListInvoicesParams): Promise<{ items: InvoiceWithTenant[]; totalItems: number }> {
    const database = assertDb();

    const conditions = [];
    if (params.tenantId) conditions.push(eq(invoices.tenantId, params.tenantId));
    if (params.status) conditions.push(eq(invoices.status, params.status));
    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const offset = (params.page - 1) * params.limit;

    const rows = await database
      .select({ invoice: invoices, tenantName: tenants.name, tenantSlug: tenants.slug })
      .from(invoices)
      .leftJoin(tenants, eq(tenants.id, invoices.tenantId))
      .where(whereClause)
      .orderBy(desc(invoices.issuedAt), desc(invoices.id))
      .limit(params.limit)
      .offset(offset);

    const totalResult = await database
      .select({ count: sql<number>`count(*)` })
      .from(invoices)
      .where(whereClause);

    return {
      items: rows.map((row) => ({
        ...toInvoice(row.invoice),
        tenantName: row.tenantName,
        tenantSlug: row.tenantSlug,
      })),
      totalItems: Number(totalResult[0]?.count ?? 0),
    };
  }
}
