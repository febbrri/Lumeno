import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import type { Job } from 'bullmq';
import { QueuedEmailService } from '@/infrastructure/queue/emailQueue';
import type { EmailQueuePort, EmailSender } from '@/infrastructure/queue/emailQueue';
import { processEmailJob } from '@/infrastructure/queue/emailWorker';
import type { SendEmailInput } from '@/infrastructure/email/EmailService';
import { MarkInvoiceAsPaidUseCase } from '@/application/use-cases/MarkInvoiceAsPaidUseCase';
import { CreateTenantWithAdminUseCase } from '@/application/use-cases/CreateTenantWithAdminUseCase';
import {
  createFakeStore,
  seedPlan,
  seedSubscription,
  FakeTenantRepository,
  FakeUserRepository,
  FakeInvoiceRepository,
  FakeEntitlementRepository,
} from '../helpers/fakeRepositories';

const mail: SendEmailInput = { to: 'admin@x.test', subject: 'Halo', html: '<p>hi</p>' };

function makeQueue(behaviour: 'ok' | 'fail') {
  const enqueue = vi.fn<(input: SendEmailInput) => Promise<void>>(async () => {
    if (behaviour === 'fail') throw new Error('Redis belum siap');
  });
  const port: EmailQueuePort = { enqueue };
  return { port, enqueue };
}

function makeSender(behaviour: 'ok' | 'fail') {
  const send = vi.fn<(input: SendEmailInput) => Promise<void>>(async () => {
    if (behaviour === 'fail') throw new Error('SMTP down');
  });
  const sender: EmailSender = { send };
  return { sender, send };
}

describe('QueuedEmailService', () => {
  beforeEach(() => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });
  afterEach(() => vi.restoreAllMocks());

  it('antrean tersedia -> cuma di-enqueue, SMTP TIDAK disentuh di jalur request', async () => {
    const queue = makeQueue('ok');
    const direct = makeSender('ok');

    await new QueuedEmailService(queue.port, direct.sender).send(mail);

    expect(queue.enqueue).toHaveBeenCalledWith(mail);
    expect(direct.send).not.toHaveBeenCalled();
  });

  it('enqueue gagal (Redis mati) -> jatuh ke kirim langsung, email tetap terkirim', async () => {
    const queue = makeQueue('fail');
    const direct = makeSender('ok');

    await new QueuedEmailService(queue.port, direct.sender).send(mail);

    expect(direct.send).toHaveBeenCalledWith(mail);
  });

  it('tanpa antrean (REDIS_URL kosong) -> kirim langsung', async () => {
    const direct = makeSender('ok');
    await new QueuedEmailService(null, direct.sender).send(mail);
    expect(direct.send).toHaveBeenCalledWith(mail);
  });

  it('antrean DAN SMTP sama-sama gagal -> TIDAK throw (request yang udah sukses gak boleh jadi error)', async () => {
    const service = new QueuedEmailService(makeQueue('fail').port, makeSender('fail').sender);
    await expect(service.send(mail)).resolves.toBeUndefined();
    expect(console.error).toHaveBeenCalled();
  });

  it('invoice sudah lunas & tersimpan, SMTP down -> markPaid tetap sukses (dulu: 500 walau data sudah commit)', async () => {
    const store = createFakeStore();
    seedPlan(store, { id: 'plan-test', name: 'Test Plan', price: 100000, billingCycle: 'monthly' });
    const tenantRepo = new FakeTenantRepository(store);
    const userRepo = new FakeUserRepository(store);
    const invoiceRepo = new FakeInvoiceRepository(store);
    const entitlementRepo = new FakeEntitlementRepository(store);

    const { tenant } = await new CreateTenantWithAdminUseCase(tenantRepo as any, userRepo as any, entitlementRepo as any).execute({
      name: 'X Academy', slug: 'x-academy',
      adminName: 'Budi', adminEmail: 'admin@x.test', adminPassword: 'rahasia123',
      planId: 'plan-test',
    });
    seedSubscription(store, { tenantId: tenant.id, planId: 'plan-test', status: 'active' });
    const invoice = await invoiceRepo.create({
      tenantId: tenant.id, subscriptionId: null, invoiceNumber: 'INV-202609-ABC123', amount: 100000, dueDate: new Date(),
    } as any);

    const brokenSmtp = new QueuedEmailService(null, makeSender('fail').sender);
    const useCase = new MarkInvoiceAsPaidUseCase(
      invoiceRepo as any, tenantRepo as any, userRepo as any, brokenSmtp as any, entitlementRepo as any
    );

    const paid = await useCase.execute(invoice.id);
    expect(paid.status).toBe('paid');
  });
});

describe('processEmailJob', () => {
  const job = { id: '1', data: mail } as unknown as Job<SendEmailInput>;

  it('mengirim isi job apa adanya lewat sender', async () => {
    const direct = makeSender('ok');
    await processEmailJob(job, direct.sender);
    expect(direct.send).toHaveBeenCalledWith(mail);
  });

  it('SMTP gagal -> error DILEMPAR (itu yang bikin BullMQ mengulang sesuai backoff)', async () => {
    await expect(processEmailJob(job, makeSender('fail').sender)).rejects.toThrow('SMTP down');
  });
});
