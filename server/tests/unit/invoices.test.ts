import { describe, it, expect, beforeEach } from 'vitest';
import { CreateInvoiceUseCase } from '@/application/use-cases/CreateInvoiceUseCase';
import { MarkInvoiceAsPaidUseCase } from '@/application/use-cases/MarkInvoiceAsPaidUseCase';
import { ListInvoicesUseCase } from '@/application/use-cases/ListInvoicesUseCase';
import { CreateTenantWithAdminUseCase } from '@/application/use-cases/CreateTenantWithAdminUseCase';
import {
  createFakeStore,
  FakeTenantRepository,
  FakeUserRepository,
  FakeInvoiceRepository,
  FakeEmailService,
  seedPlan,
  seedSubscription,
  FakeEntitlementRepository,
  type FakeStore,
} from '../helpers/fakeRepositories';

describe('Fitur Invoice', () => {
  let store: FakeStore;
  let tenantRepo: FakeTenantRepository;
  let userRepo: FakeUserRepository;
  let invoiceRepo: FakeInvoiceRepository;
  let emailService: FakeEmailService;
  let tenantId: string;

  beforeEach(async () => {
    store = createFakeStore();
    seedPlan(store, { id: 'plan-test', name: 'Test Plan', price: 100000, billingCycle: 'monthly' });
    tenantRepo = new FakeTenantRepository(store);
    userRepo = new FakeUserRepository(store);
    invoiceRepo = new FakeInvoiceRepository(store);
    emailService = new FakeEmailService();

    const createUseCase = new CreateTenantWithAdminUseCase(tenantRepo as any, userRepo as any, new FakeEntitlementRepository(store) as any);
    const { tenant } = await createUseCase.execute({
      name: 'X Academy', slug: 'x-academy',
      adminName: 'Budi', adminEmail: 'admin@x.test', adminPassword: 'rahasia123',
      planId: 'plan-test',
    });
    tenantId = tenant.id;

    seedPlan(store, { id: 'plan-basic', name: 'Basic', price: 300000, billingCycle: 'monthly' });
    seedSubscription(store, { tenantId, planId: 'plan-basic', status: 'active' });
  });

  describe('CreateInvoiceUseCase', () => {
    it('nominal invoice diambil otomatis dari harga plan aktif tenant', async () => {
      const useCase = new CreateInvoiceUseCase(tenantRepo as any, userRepo as any, invoiceRepo as any, emailService as any);
      const invoice = await useCase.execute(tenantId);

      expect(invoice.amount).toBe(300000);
      expect(invoice.status).toBe('unpaid');
      expect(invoice.tenantId).toBe(tenantId);
    });

    it('nomor invoice formatnya INV-YYYYMM-xxx dan unik tiap dibikin', async () => {
      const useCase = new CreateInvoiceUseCase(tenantRepo as any, userRepo as any, invoiceRepo as any, emailService as any);
      const invoice1 = await useCase.execute(tenantId);
      const invoice2 = await useCase.execute(tenantId);

      expect(invoice1.invoiceNumber).toMatch(/^INV-\d{6}-[A-F0-9]+$/);
      expect(invoice1.invoiceNumber).not.toBe(invoice2.invoiceNumber);
    });

    it('email invoice terkirim ke admin tenant yang bersangkutan', async () => {
      const useCase = new CreateInvoiceUseCase(tenantRepo as any, userRepo as any, invoiceRepo as any, emailService as any);
      await useCase.execute(tenantId);

      expect(emailService.sentEmails).toHaveLength(1);
      expect(emailService.sentEmails[0]!.to).toBe('admin@x.test');
      expect(emailService.sentEmails[0]!.subject).toContain('Invoice');
    });

    it('tenant tanpa subscription aktif -> ditolak, gak bisa dibikinin invoice', async () => {
      const createUseCase = new CreateTenantWithAdminUseCase(tenantRepo as any, userRepo as any, new FakeEntitlementRepository(store) as any);
      const { tenant: tenantTanpaPlan } = await createUseCase.execute({
        name: 'Y Academy', slug: 'y-academy',
        adminName: 'Sari', adminEmail: 'admin@y.test', adminPassword: 'rahasia123',
        planId: 'plan-test',
      });
      store.subscriptionsByTenantId.delete(tenantTanpaPlan.id);

      const useCase = new CreateInvoiceUseCase(tenantRepo as any, userRepo as any, invoiceRepo as any, emailService as any);
      await expect(useCase.execute(tenantTanpaPlan.id)).rejects.toMatchObject({ statusCode: 400 });
    });

    it('tenantId yang gak ketemu -> 404', async () => {
      const useCase = new CreateInvoiceUseCase(tenantRepo as any, userRepo as any, invoiceRepo as any, emailService as any);
      await expect(useCase.execute('tenant-ngasal')).rejects.toMatchObject({ statusCode: 404 });
    });
  });

  describe('MarkInvoiceAsPaidUseCase', () => {
    it('ubah status ke paid, isi paidAt, dan kirim email konfirmasi', async () => {
      const createUseCase = new CreateInvoiceUseCase(tenantRepo as any, userRepo as any, invoiceRepo as any, emailService as any);
      const invoice = await createUseCase.execute(tenantId);

      const markPaidUseCase = new MarkInvoiceAsPaidUseCase(invoiceRepo as any, tenantRepo as any, userRepo as any, emailService as any, new FakeEntitlementRepository(store) as any);
      const paid = await markPaidUseCase.execute(invoice.id);

      expect(paid.status).toBe('paid');
      expect(paid.paidAt).not.toBeNull();
      expect(emailService.sentEmails).toHaveLength(2); 
      expect(emailService.sentEmails[1]!.subject).toContain('Pembayaran Diterima');
    });

    it('invoice yang UDAH paid gak bisa di-mark-paid lagi (409)', async () => {
      const createUseCase = new CreateInvoiceUseCase(tenantRepo as any, userRepo as any, invoiceRepo as any, emailService as any);
      const invoice = await createUseCase.execute(tenantId);

      const markPaidUseCase = new MarkInvoiceAsPaidUseCase(invoiceRepo as any, tenantRepo as any, userRepo as any, emailService as any, new FakeEntitlementRepository(store) as any);
      await markPaidUseCase.execute(invoice.id);

      await expect(markPaidUseCase.execute(invoice.id)).rejects.toMatchObject({ statusCode: 409 });
    });

    it('invoiceId yang gak ketemu -> 404', async () => {
      const markPaidUseCase = new MarkInvoiceAsPaidUseCase(invoiceRepo as any, tenantRepo as any, userRepo as any, emailService as any, new FakeEntitlementRepository(store) as any);
      await expect(markPaidUseCase.execute('invoice-ngasal')).rejects.toMatchObject({ statusCode: 404 });
    });
  });

  describe('ListInvoicesUseCase', () => {
    it('filter by tenantId cuma nampilin invoice tenant itu', async () => {
      const createUseCase = new CreateInvoiceUseCase(tenantRepo as any, userRepo as any, invoiceRepo as any, emailService as any);
      await createUseCase.execute(tenantId);

      const listUseCase = new ListInvoicesUseCase(invoiceRepo as any);
      const result = await listUseCase.execute({ tenantId });

      expect(result.items).toHaveLength(1);
      expect(result.items[0]!.tenantId).toBe(tenantId);
    });

    it('filter by status cuma nampilin yang statusnya cocok', async () => {
      const createUseCase = new CreateInvoiceUseCase(tenantRepo as any, userRepo as any, invoiceRepo as any, emailService as any);
      const invoice = await createUseCase.execute(tenantId);
      const markPaidUseCase = new MarkInvoiceAsPaidUseCase(invoiceRepo as any, tenantRepo as any, userRepo as any, emailService as any, new FakeEntitlementRepository(store) as any);
      await markPaidUseCase.execute(invoice.id);

      const listUseCase = new ListInvoicesUseCase(invoiceRepo as any);
      const unpaidResult = await listUseCase.execute({ status: 'unpaid' });
      const paidResult = await listUseCase.execute({ status: 'paid' });

      expect(unpaidResult.items).toHaveLength(0);
      expect(paidResult.items).toHaveLength(1);
    });
  });
});
