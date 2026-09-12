import { describe, it, expect, beforeEach } from 'vitest';
import { createHash } from 'crypto';
import bcrypt from 'bcrypt';
import { RequestPasswordResetUseCase } from '@/application/use-cases/RequestPasswordResetUseCase';
import { ResetPasswordUseCase } from '@/application/use-cases/ResetPasswordUseCase';
import { CreateTenantWithAdminUseCase } from '@/application/use-cases/CreateTenantWithAdminUseCase';
import {
  seedPlan,
  createFakeStore,
  FakeTenantRepository,
  FakeUserRepository,
  FakePasswordResetRepository,
  FakeEmailService,
  FakeEntitlementRepository,
  type FakeStore,
} from '../helpers/fakeRepositories';

function extractOtpFromEmail(html: string): string {
  const match = html.match(/<h2[^>]*>(\d{6})<\/h2>/);
  if (!match || !match[1]) throw new Error('Kode OTP gak ketemu di email');
  return match[1];
}

describe('Fitur Forgot Password (OTP)', () => {
  let store: FakeStore;
  let userRepo: FakeUserRepository;
  let emailService: FakeEmailService;
  let requestResetUseCase: RequestPasswordResetUseCase;
  let resetPasswordUseCase: ResetPasswordUseCase;

  beforeEach(async () => {
    store = createFakeStore();
    seedPlan(store, { id: 'plan-test', name: 'Test Plan', price: 100000, billingCycle: 'monthly' });
    userRepo = new FakeUserRepository(store);
    const resetRepo = new FakePasswordResetRepository(store);
    emailService = new FakeEmailService();

    requestResetUseCase = new RequestPasswordResetUseCase(userRepo, resetRepo, emailService);
    resetPasswordUseCase = new ResetPasswordUseCase(userRepo, resetRepo);

    const tenantRepo = new FakeTenantRepository(store);
    const createUseCase = new CreateTenantWithAdminUseCase(tenantRepo as any, userRepo as any, new FakeEntitlementRepository(store) as any);
    await createUseCase.execute({
      name: 'X Academy', slug: 'x-academy',
      adminName: 'Budi', adminEmail: 'admin@x.test', adminPassword: 'passwordLama123',
      planId: 'plan-test',
    });
  });

  it('minta reset -> email kekirim, isinya kode 6 digit', async () => {
    await requestResetUseCase.execute('admin@x.test');

    expect(emailService.sentEmails).toHaveLength(1);
    expect(emailService.sentEmails[0]!.to).toBe('admin@x.test');
    const otp = extractOtpFromEmail(emailService.sentEmails[0]!.html);
    expect(otp).toMatch(/^\d{6}$/);
  });

  it('email yang gak terdaftar -> TETAP gak error dan TIDAK ngirim email', async () => {
    await expect(requestResetUseCase.execute('gak-terdaftar@test.com')).resolves.not.toThrow();
    expect(store.passwordResetTokens.size).toBe(0);
  });

  it('kode yang bener -> berhasil ubah password', async () => {
    await requestResetUseCase.execute('admin@x.test');
    const otp = extractOtpFromEmail(emailService.sentEmails[0]!.html);

    await resetPasswordUseCase.execute('admin@x.test', otp, 'passwordBaru456');

    const user = await userRepo.findByEmail('admin@x.test');
    await expect(bcrypt.compare('passwordBaru456', user!.passwordHash)).resolves.toBe(true);
    await expect(bcrypt.compare('passwordLama123', user!.passwordHash)).resolves.toBe(false);
  });

  it('kode yang sama TIDAK BISA dipake dua kali', async () => {
    await requestResetUseCase.execute('admin@x.test');
    const otp = extractOtpFromEmail(emailService.sentEmails[0]!.html);

    await resetPasswordUseCase.execute('admin@x.test', otp, 'passwordBaru456');

    await expect(resetPasswordUseCase.execute('admin@x.test', otp, 'passwordLagi789')).rejects.toMatchObject({
      statusCode: 400,
    });
  });

  it('kode yang salah -> ditolak, TIDAK ngubah password', async () => {
    await requestResetUseCase.execute('admin@x.test');

    await expect(resetPasswordUseCase.execute('admin@x.test', '000000', 'passwordBaru456')).rejects.toMatchObject({
      statusCode: 400,
    });

    const user = await userRepo.findByEmail('admin@x.test');
    await expect(bcrypt.compare('passwordLama123', user!.passwordHash)).resolves.toBe(true);
  });

  it('salah 5 kali -> kode terkunci, kode yang BENER pun ditolak setelahnya', async () => {
    await requestResetUseCase.execute('admin@x.test');
    const otp = extractOtpFromEmail(emailService.sentEmails[0]!.html);

    for (let i = 0; i < 5; i++) {
      await expect(resetPasswordUseCase.execute('admin@x.test', '000000', 'passwordBaru456')).rejects.toMatchObject({
        statusCode: 400,
      });
    }

    await expect(resetPasswordUseCase.execute('admin@x.test', otp, 'passwordBaru456')).rejects.toMatchObject({
      statusCode: 400,
    });
  });

  it('kode udah expired -> ditolak', async () => {
    await requestResetUseCase.execute('admin@x.test');
    const otp = extractOtpFromEmail(emailService.sentEmails[0]!.html);

    const record = [...store.passwordResetTokens.values()][0]!;
    store.passwordResetTokens.set(record.id, { ...record, expiresAt: new Date(Date.now() - 1000) });

    await expect(resetPasswordUseCase.execute('admin@x.test', otp, 'passwordBaru456')).rejects.toMatchObject({
      statusCode: 400,
    });
  });

  it('yang kesimpen di database itu HASH-nya, bukan kode OTP mentah', async () => {
    await requestResetUseCase.execute('admin@x.test');
    const otp = extractOtpFromEmail(emailService.sentEmails[0]!.html);
    const record = [...store.passwordResetTokens.values()][0]!;

    expect(record.otpHash).not.toBe(otp);
    expect(record.otpHash).toBe(createHash('sha256').update(otp).digest('hex'));
  });
});