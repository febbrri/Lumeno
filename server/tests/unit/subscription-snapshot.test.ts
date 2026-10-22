import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { CreateTenantWithAdminUseCase } from '@/application/use-cases/CreateTenantWithAdminUseCase';
import { CreateInvoiceUseCase } from '@/application/use-cases/CreateInvoiceUseCase';
import { MarkInvoiceAsPaidUseCase } from '@/application/use-cases/MarkInvoiceAsPaidUseCase';
import { UpdateSubscriptionPlanUseCase } from '@/application/use-cases/UpdateSubscriptionPlanUseCase';
import { GetDashboardStatsUseCase } from '@/application/use-cases/GetDashboardStatsUseCase';
import {
  addMonths,
  computeRenewalEndDate,
  monthlyRecurringAmount,
  resolveBillingTerms,
  snapshotFromPlan,
} from '@/domain/billing';
import {
  createFakeStore,
  seedPlan,
  FakeTenantRepository,
  FakeUserRepository,
  FakeInvoiceRepository,
  FakeEmailService,
  FakeEntitlementRepository,
  FakeDashboardRepository,
  type FakeStore,
} from '../helpers/fakeRepositories';

describe('Billing helpers', () => {
  it('addMonths menjaga tanggal di akhir bulan (31 Jan + 1 bulan = akhir Feb)', () => {
    expect(addMonths(new Date(2027, 0, 31, 9), 1)).toEqual(new Date(2027, 1, 28, 9));
    expect(addMonths(new Date(2028, 0, 31, 9), 1)).toEqual(new Date(2028, 1, 29, 9));
    expect(addMonths(new Date(2026, 10, 15, 9), 12)).toEqual(new Date(2027, 10, 15, 9));
  });

  it('computeRenewalEndDate lanjut dari endDate kalau masih aktif, dari sekarang kalau udah lewat', () => {
    const now = new Date(2026, 8, 21, 10);

    expect(computeRenewalEndDate(new Date(2026, 9, 5, 10), 'monthly', now)).toEqual(new Date(2026, 10, 5, 10));
    expect(computeRenewalEndDate(new Date(2026, 7, 1, 10), 'monthly', now)).toEqual(new Date(2026, 9, 21, 10));
  });

  it('cycle yearly nambah 12 bulan, cycle lain default ke 1 bulan', () => {
    const now = new Date(2026, 8, 21, 10);

    expect(computeRenewalEndDate(new Date(2026, 9, 5, 10), 'Yearly', now)).toEqual(new Date(2027, 9, 5, 10));
    expect(computeRenewalEndDate(new Date(2026, 9, 5, 10), 'custom', now)).toEqual(new Date(2026, 10, 5, 10));
  });

  it('resolveBillingTerms pakai snapshot, fallback ke plan kalau snapshot kosong', () => {
    const plan = { price: 300000, billingCycle: 'monthly' };

    expect(resolveBillingTerms({ priceSnapshot: 100000, billingCycleSnapshot: 'yearly' }, plan)).toEqual({
      price: 100000,
      billingCycle: 'yearly',
    });
    expect(resolveBillingTerms({ priceSnapshot: null, billingCycleSnapshot: null }, plan)).toEqual({
      price: 300000,
      billingCycle: 'monthly',
    });
  });

  it('monthlyRecurringAmount menormalisasi yearly per bulan', () => {
    expect(monthlyRecurringAmount({ price: 1200000, billingCycle: 'yearly' })).toBe(100000);
    expect(monthlyRecurringAmount({ price: 300000, billingCycle: 'monthly' })).toBe(300000);
    expect(snapshotFromPlan({ price: 500, billingCycle: 'monthly' })).toEqual({
      priceSnapshot: 500,
      billingCycleSnapshot: 'monthly',
    });
  });
});

describe('Snapshot harga & siklus subscription', () => {
  let store: FakeStore;
  let tenantRepo: FakeTenantRepository;
  let userRepo: FakeUserRepository;
  let invoiceRepo: FakeInvoiceRepository;
  let entitlementRepo: FakeEntitlementRepository;
  let emailService: FakeEmailService;
  let tenantId: string;

  const createInvoiceUseCase = () =>
    new CreateInvoiceUseCase(tenantRepo as any, userRepo as any, invoiceRepo as any, emailService as any);
  const markPaidUseCase = () =>
    new MarkInvoiceAsPaidUseCase(
      invoiceRepo as any,
      tenantRepo as any,
      userRepo as any,
      emailService as any,
      entitlementRepo as any
    );
  const patchSubscription = (patch: Record<string, unknown>) => {
    const current = store.subscriptionsByTenantId.get(tenantId)!;
    store.subscriptionsByTenantId.set(tenantId, { ...current, ...patch });
  };

  beforeEach(async () => {
    store = createFakeStore();
    seedPlan(store, { id: 'plan-test', name: 'Test Plan', price: 100000, billingCycle: 'monthly' });
    seedPlan(store, { id: 'plan-pro', name: 'Pro', price: 1200000, billingCycle: 'yearly' });
    tenantRepo = new FakeTenantRepository(store);
    userRepo = new FakeUserRepository(store);
    invoiceRepo = new FakeInvoiceRepository(store);
    entitlementRepo = new FakeEntitlementRepository(store);
    emailService = new FakeEmailService();

    const createTenant = new CreateTenantWithAdminUseCase(tenantRepo as any, userRepo as any, entitlementRepo as any);
    const { tenant } = await createTenant.execute({
      name: 'X Academy',
      slug: 'x-academy',
      adminName: 'Budi',
      adminEmail: 'admin@x.test',
      adminPassword: 'rahasia123',
      planId: 'plan-test',
    });
    tenantId = tenant.id;
  });

  describe('perubahan plan & harga', () => {
    it('ganti plan memperbarui snapshot harga dan siklus sesuai plan baru', async () => {
      const updated = await new UpdateSubscriptionPlanUseCase(entitlementRepo as any).execute(tenantId, 'plan-pro');

      expect(updated.planId).toBe('plan-pro');
      expect(updated.priceSnapshot).toBe(1200000);
      expect(updated.billingCycleSnapshot).toBe('yearly');
    });

    it('harga plan naik setelah tenant berlangganan -> invoice tetap pakai harga snapshot', async () => {
      store.plansById.set('plan-test', { ...store.plansById.get('plan-test')!, price: 999999 });

      const invoice = await createInvoiceUseCase().execute(tenantId);

      expect(invoice.amount).toBe(100000);
    });

    it('subscription lama tanpa snapshot -> invoice fallback ke harga plan saat ini', async () => {
      patchSubscription({ priceSnapshot: null, billingCycleSnapshot: null });
      store.plansById.set('plan-test', { ...store.plansById.get('plan-test')!, price: 250000 });

      const invoice = await createInvoiceUseCase().execute(tenantId);

      expect(invoice.amount).toBe(250000);
    });

    it('MRR dihitung dari snapshot, bukan harga plan terbaru', async () => {
      store.plansById.set('plan-test', { ...store.plansById.get('plan-test')!, price: 999999 });
      const stats = await new GetDashboardStatsUseCase(new FakeDashboardRepository(store) as any).execute();

      expect(stats.mrr).toBe(100000);
    });

    it('MRR menormalisasi snapshot yearly per bulan', async () => {
      await new UpdateSubscriptionPlanUseCase(entitlementRepo as any).execute(tenantId, 'plan-pro');
      const stats = await new GetDashboardStatsUseCase(new FakeDashboardRepository(store) as any).execute();

      expect(stats.mrr).toBe(100000);
    });
  });

  describe('Mark as Paid memperpanjang subscription', () => {
    beforeEach(() => {
      vi.useFakeTimers({ toFake: ['Date'] });
      vi.setSystemTime(new Date(2026, 8, 21, 10));
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it('cycle monthly: endDate +1 bulan dari endDate yang masih berjalan', async () => {
      patchSubscription({ endDate: new Date(2026, 9, 5, 10) });
      const invoice = await createInvoiceUseCase().execute(tenantId);

      await markPaidUseCase().execute(invoice.id);

      const subscription = store.subscriptionsByTenantId.get(tenantId)!;
      expect(subscription.endDate).toEqual(new Date(2026, 10, 5, 10));
      expect(subscription.status).toBe('active');
    });

    it('subscription yang udah lewat masa aktifnya -> dihitung 1 bulan dari tanggal bayar', async () => {
      patchSubscription({ endDate: new Date(2026, 7, 1, 10) });
      const invoice = await createInvoiceUseCase().execute(tenantId);

      await markPaidUseCase().execute(invoice.id);

      expect(store.subscriptionsByTenantId.get(tenantId)!.endDate).toEqual(new Date(2026, 9, 21, 10));
    });

    it('cycle yearly dari snapshot: endDate +1 tahun', async () => {
      await new UpdateSubscriptionPlanUseCase(entitlementRepo as any).execute(tenantId, 'plan-pro');
      patchSubscription({ endDate: new Date(2026, 9, 5, 10) });
      const invoice = await createInvoiceUseCase().execute(tenantId);

      await markPaidUseCase().execute(invoice.id);

      expect(invoice.amount).toBe(1200000);
      expect(store.subscriptionsByTenantId.get(tenantId)!.endDate).toEqual(new Date(2027, 9, 5, 10));
    });

    it('subscription lama tanpa snapshot -> siklus diambil dari plan', async () => {
      patchSubscription({ priceSnapshot: null, billingCycleSnapshot: null, planId: 'plan-pro', endDate: new Date(2026, 9, 5, 10) });
      const invoice = await createInvoiceUseCase().execute(tenantId);

      await markPaidUseCase().execute(invoice.id);

      expect(store.subscriptionsByTenantId.get(tenantId)!.endDate).toEqual(new Date(2027, 9, 5, 10));
    });

    it('status past_due dan trial otomatis jadi active setelah invoice dibayar', async () => {
      const invoice = await createInvoiceUseCase().execute(tenantId);

      patchSubscription({ status: 'past_due' });
      await markPaidUseCase().execute(invoice.id);
      expect(store.subscriptionsByTenantId.get(tenantId)!.status).toBe('active');

      const secondInvoice = await createInvoiceUseCase().execute(tenantId);
      patchSubscription({ status: 'trial' });
      await markPaidUseCase().execute(secondInvoice.id);
      expect(store.subscriptionsByTenantId.get(tenantId)!.status).toBe('active');
    });

    it('subscription canceled tetap canceled, cuma masa aktifnya yang ditambah', async () => {
      const invoice = await createInvoiceUseCase().execute(tenantId);
      patchSubscription({ status: 'canceled', endDate: new Date(2026, 9, 5, 10) });

      await markPaidUseCase().execute(invoice.id);

      const subscription = store.subscriptionsByTenantId.get(tenantId)!;
      expect(subscription.status).toBe('canceled');
      expect(subscription.endDate).toEqual(new Date(2026, 10, 5, 10));
    });

    it('invoice canceled ditolak (409) dan subscription gak berubah', async () => {
      const invoice = await createInvoiceUseCase().execute(tenantId);
      store.invoices.set(invoice.id, { ...invoice, status: 'canceled' });
      const endDateBefore = store.subscriptionsByTenantId.get(tenantId)!.endDate;

      await expect(markPaidUseCase().execute(invoice.id)).rejects.toMatchObject({ statusCode: 409 });
      expect(store.subscriptionsByTenantId.get(tenantId)!.endDate).toEqual(endDateBefore);
    });

    it('mark paid dua kali -> 409 dan masa aktif gak ditambah dobel', async () => {
      patchSubscription({ endDate: new Date(2026, 9, 5, 10) });
      const invoice = await createInvoiceUseCase().execute(tenantId);
      await markPaidUseCase().execute(invoice.id);

      await expect(markPaidUseCase().execute(invoice.id)).rejects.toMatchObject({ statusCode: 409 });
      expect(store.subscriptionsByTenantId.get(tenantId)!.endDate).toEqual(new Date(2026, 10, 5, 10));
    });

    it('email konfirmasi menyebut masa aktif baru', async () => {
      const invoice = await createInvoiceUseCase().execute(tenantId);

      await markPaidUseCase().execute(invoice.id);

      const confirmation = emailService.sentEmails.find((mail) => mail.subject.includes('Pembayaran Diterima'));
      expect(confirmation?.html).toContain('Masa aktif langganan diperpanjang');
    });
  });
});
