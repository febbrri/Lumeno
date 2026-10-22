import { describe, it, expect, beforeEach } from 'vitest';
import { ListInvoicesUseCase } from '@/application/use-cases/ListInvoicesUseCase';
import { createFakeStore, FakeInvoiceRepository, type FakeStore } from '../helpers/fakeRepositories';
import type { Invoice } from '@/domain/invoices';

describe('ListInvoicesUseCase (Master Invoices)', () => {
  let store: FakeStore;
  const now = new Date('2026-10-03T00:00:00Z');

  const addInvoice = (overrides: Partial<Invoice> & Pick<Invoice, 'id' | 'tenantId'>) => {
    const invoice: Invoice = {
      subscriptionId: null,
      invoiceNumber: `INV-${overrides.id}`,
      amount: 300000,
      status: 'unpaid',
      issuedAt: new Date('2026-09-01T00:00:00Z'),
      dueDate: new Date('2026-09-15T00:00:00Z'),
      paidAt: null,
      ...overrides,
    };
    store.invoices.set(invoice.id, invoice);
  };

  const build = () => new ListInvoicesUseCase(new FakeInvoiceRepository(store) as any, () => now);

  beforeEach(() => {
    store = createFakeStore();
    for (const [id, name, slug] of [
      ['tenant-a', 'Bimbel A', 'bimbel-a'],
      ['tenant-b', 'Bimbel B', 'bimbel-b'],
    ] as const) {
      store.tenants.set(id, { id, name, slug, logoUrl: null, description: null, status: 'ACTIVE', storageUsedMb: 0, createdAt: new Date() });
    }
  });

  it('setiap baris membawa nama dan slug tenant, jadi tabel tidak perlu lookup tambahan', async () => {
    addInvoice({ id: 'i1', tenantId: 'tenant-a' });

    const { items } = await build().execute({});
    expect(items[0]).toMatchObject({ tenantName: 'Bimbel A', tenantSlug: 'bimbel-a' });
  });

  it('diurutkan dari invoice terbaru sehingga halaman tidak acak', async () => {
    addInvoice({ id: 'lama', tenantId: 'tenant-a', issuedAt: new Date('2026-07-01T00:00:00Z') });
    addInvoice({ id: 'baru', tenantId: 'tenant-b', issuedAt: new Date('2026-10-01T00:00:00Z') });
    addInvoice({ id: 'tengah', tenantId: 'tenant-a', issuedAt: new Date('2026-08-01T00:00:00Z') });

    const { items } = await build().execute({});
    expect(items.map((i) => i.id)).toEqual(['baru', 'tengah', 'lama']);
  });

  it('pagination memotong hasil yang sudah terurut', async () => {
    for (let day = 1; day <= 5; day++) {
      addInvoice({ id: `i${day}`, tenantId: 'tenant-a', issuedAt: new Date(`2026-09-0${day}T00:00:00Z`) });
    }

    const page2 = await build().execute({ page: 2, limit: 2 });
    expect(page2.items.map((i) => i.id)).toEqual(['i3', 'i2']);
    expect(page2.pagination).toEqual({ currentPage: 2, totalPages: 3, totalItems: 5, limit: 2 });
  });

  it('filter tenant dan status tetap bekerja', async () => {
    addInvoice({ id: 'a-unpaid', tenantId: 'tenant-a' });
    addInvoice({ id: 'a-paid', tenantId: 'tenant-a', status: 'paid', paidAt: new Date('2026-09-10T00:00:00Z') });
    addInvoice({ id: 'b-unpaid', tenantId: 'tenant-b' });

    const result = await build().execute({ tenantId: 'tenant-a', status: 'unpaid' });
    expect(result.items.map((i) => i.id)).toEqual(['a-unpaid']);
  });

  describe('isOverdue', () => {
    it('unpaid yang jatuh temponya sudah lewat -> true', async () => {
      addInvoice({ id: 'telat', tenantId: 'tenant-a', dueDate: new Date('2026-09-15T00:00:00Z') });
      expect((await build().execute({})).items[0]?.isOverdue).toBe(true);
    });

    it('unpaid yang belum jatuh tempo -> false', async () => {
      addInvoice({ id: 'aman', tenantId: 'tenant-a', dueDate: new Date('2026-10-20T00:00:00Z') });
      expect((await build().execute({})).items[0]?.isOverdue).toBe(false);
    });

    it('paid tidak pernah dianggap telat walau due date sudah lewat', async () => {
      addInvoice({ id: 'lunas', tenantId: 'tenant-a', status: 'paid', paidAt: new Date('2026-09-20T00:00:00Z') });
      expect((await build().execute({})).items[0]?.isOverdue).toBe(false);
    });

    it('status overdue di database selalu true', async () => {
      addInvoice({ id: 'od', tenantId: 'tenant-a', status: 'overdue', dueDate: new Date('2026-12-01T00:00:00Z') });
      expect((await build().execute({})).items[0]?.isOverdue).toBe(true);
    });
  });
});
