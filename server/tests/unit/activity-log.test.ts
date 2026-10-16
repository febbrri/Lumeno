import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import express from 'express';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { ListActivityLogsUseCase } from '@/application/use-cases/ListActivityLogsUseCase';
import { ActivityLogService } from '@/application/services/ActivityLogService';
import { createActivityLogMiddleware, setActivityActor } from '@/presentation/middleware/activityLogMiddleware';
import { listActivityLogsQuerySchema } from '@/presentation/dtos/ActivityLogDTO';
import {
  extractAuthEmail,
  extractResponseTenantId,
  extractTargetTenantId,
  resolveActivityAction,
  resolveActivityStatus,
} from '@/domain/activityLogs';
import type { CreateActivityLogInput } from '@/domain/activityLogs';
import type { Tenant } from '@/domain/tenants';
import { createFakeStore, FakeActivityLogRepository, type FakeStore } from '../helpers/fakeRepositories';

const TENANT_A = '11111111-1111-4111-8111-111111111111';
const TENANT_B = '22222222-2222-4222-8222-222222222222';
const ADMIN_A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const SUPER_ADMIN = 'ffffffff-ffff-4fff-8fff-ffffffffffff';

function baseEntry(overrides: Partial<CreateActivityLogInput> = {}): CreateActivityLogInput {
  return {
    tenantId: TENANT_A,
    userId: ADMIN_A,
    actorName: 'Budi',
    actorEmail: 'budi@a.test',
    role: 'tenant_admin',
    action: 'tenant.update',
    method: 'PATCH',
    path: `/api/tenants/${TENANT_A}`,
    statusCode: 200,
    status: 'success',
    message: null,
    ipAddress: '127.0.0.1',
    userAgent: 'vitest',
    ...overrides,
  };
}

function fakeTenant(id: string, name: string, slug: string): Tenant {
  return { id, name, slug, logoUrl: null, description: null, status: 'ACTIVE', storageUsedMb: 0, createdAt: new Date() };
}

describe('Activity log - helper domain', () => {
  it('status diturunkan dari status code: 2xx/3xx success, 4xx failed, 5xx error', () => {
    expect(resolveActivityStatus(200)).toBe('success');
    expect(resolveActivityStatus(302)).toBe('success');
    expect(resolveActivityStatus(401)).toBe('failed');
    expect(resolveActivityStatus(409)).toBe('failed');
    expect(resolveActivityStatus(500)).toBe('error');
  });

  it('route yang dikenal dipetakan ke kode aksi yang stabil', () => {
    expect(resolveActivityAction('POST', '/api/auth/login')).toEqual({ action: 'auth.login', known: true });
    expect(resolveActivityAction('PATCH', `/api/tenants/${TENANT_A}/status`)).toEqual({
      action: 'tenant.update_status',
      known: true,
    });
    expect(resolveActivityAction('patch', `/api/invoices/${TENANT_A}/mark-paid/`)).toEqual({
      action: 'invoice.mark_paid',
      known: true,
    });
    expect(resolveActivityAction('PUT', `/api/subscriptions/${TENANT_A}/overrides/live_exam`).action).toBe(
      'subscription.set_override'
    );
    expect(resolveActivityAction('PATCH', `/api/plans/${TENANT_A}`)).toEqual({ action: 'plan.update', known: true });
    expect(resolveActivityAction('PATCH', `/api/plans/${TENANT_A}/status`)).toEqual({ action: 'plan.update_status', known: true });
    expect(resolveActivityAction('PATCH', '/api/profile')).toEqual({ action: 'profile.update', known: true });
    expect(resolveActivityAction('PATCH', '/api/profile/password')).toEqual({ action: 'profile.change_password', known: true });
    expect(resolveActivityAction('POST', `/api/tenants/${TENANT_A}/users`)).toEqual({ action: 'user.create', known: true });
    expect(resolveActivityAction('PATCH', `/api/tenants/${TENANT_A}/users/${TENANT_B}`)).toEqual({ action: 'user.update', known: true });
    expect(resolveActivityAction('PATCH', `/api/tenants/${TENANT_A}/users/${TENANT_B}/status`)).toEqual({ action: 'user.update_status', known: true });
    expect(resolveActivityAction('POST', `/api/tenants/${TENANT_A}/users/${TENANT_B}/reset-password`)).toEqual({ action: 'user.reset_password', known: true });
    expect(resolveActivityAction('POST', `/api/tenants/${TENANT_A}/enrollments`)).toEqual({ action: 'enrollment.create', known: true });
    expect(resolveActivityAction('PATCH', `/api/tenants/${TENANT_A}/enrollments/${TENANT_B}`)).toEqual({ action: 'enrollment.update_dates', known: true });
    expect(resolveActivityAction('POST', `/api/tenants/${TENANT_A}/enrollments/${TENANT_B}/transfer-mentor`)).toEqual({ action: 'enrollment.transfer_mentor', known: true });
    expect(resolveActivityAction('PATCH', `/api/tenants/${TENANT_A}/enrollments/${TENANT_B}/status`)).toEqual({ action: 'enrollment.update_status', known: true });
    expect(resolveActivityAction('POST', `/api/tenants/${TENANT_A}/courses`)).toEqual({ action: 'course.register', known: true });
    expect(resolveActivityAction('POST', `/api/tenants/${TENANT_A}/classes`)).toEqual({ action: 'class.create', known: true });
    expect(resolveActivityAction('PATCH', `/api/tenants/${TENANT_A}/classes/${TENANT_B}`)).toEqual({ action: 'class.update', known: true });
    expect(resolveActivityAction('POST', `/api/tenants/${TENANT_A}/classes/${TENANT_B}/mentors`)).toEqual({ action: 'class.add_mentor', known: true });
    expect(resolveActivityAction('DELETE', `/api/tenants/${TENANT_A}/classes/${TENANT_B}/mentors/${TENANT_A}`)).toEqual({ action: 'class.remove_mentor', known: true });
    expect(resolveActivityAction('POST', `/api/tenants/${TENANT_A}/classes/${TENANT_B}/students/bulk-enroll`)).toEqual({ action: 'class.bulk_enroll', known: true });
    expect(resolveActivityAction('POST', `/api/tenants/${TENANT_A}/classes/${TENANT_B}/students/bulk-kick`)).toEqual({ action: 'class.bulk_kick', known: true });
    expect(resolveActivityAction('POST', `/api/tenants/${TENANT_A}/classes/${TENANT_B}/milestones`)).toEqual({ action: 'class.create_milestone', known: true });
    expect(resolveActivityAction('PUT', `/api/tenants/${TENANT_A}/classes/${TENANT_B}/milestones/order`)).toEqual({ action: 'class.reorder_milestones', known: true });
    expect(resolveActivityAction('PATCH', `/api/tenants/${TENANT_A}/classes/${TENANT_B}/milestones/${TENANT_A}`)).toEqual({ action: 'class.update_milestone', known: true });
    expect(resolveActivityAction('DELETE', `/api/tenants/${TENANT_A}/classes/${TENANT_B}/milestones/${TENANT_A}`)).toEqual({ action: 'class.delete_milestone', known: true });
  });

  it('route yang gak dikenal jatuh ke label generik dengan UUID dinormalisasi', () => {
    expect(resolveActivityAction('DELETE', `/api/things/${TENANT_A}/items`)).toEqual({
      action: 'DELETE /api/things/:id/items',
      known: false,
    });
  });

  it('tenant target diambil dari path atau body, hanya kalau berbentuk UUID', () => {
    expect(extractTargetTenantId(`/api/tenants/${TENANT_A}/profile`, undefined)).toBe(TENANT_A);
    expect(extractTargetTenantId('/api/tenants/check-slug', undefined)).toBeNull();
    expect(extractTargetTenantId('/api/invoices', { tenantId: TENANT_B })).toBe(TENANT_B);
    expect(extractTargetTenantId('/api/invoices', { tenantId: 'ngasal' })).toBeNull();
    expect(extractTargetTenantId('/api/invoices', null)).toBeNull();
  });

  it('tenant dibaca dari respons: pembuatan tenant atau objek (invoice/subscription) yang punya tenantId', () => {
    expect(extractResponseTenantId({ data: { tenant: { id: TENANT_A } } })).toBe(TENANT_A);
    expect(extractResponseTenantId({ data: { id: 'x', tenantId: TENANT_B } })).toBe(TENANT_B);
    expect(extractResponseTenantId({ data: { tenantId: 'bukan-uuid' } })).toBeNull();
    expect(extractResponseTenantId({ data: { tenant: { id: 'bukan-uuid' } } })).toBeNull();
    expect(extractResponseTenantId({ success: true })).toBeNull();
    expect(extractResponseTenantId(null)).toBeNull();
  });

  it('email hanya diambil untuk aksi auth dan dipotong maksimal 255 karakter', () => {
    expect(extractAuthEmail('auth.login', { email: 'a@b.test', password: 'rahasia' })).toBe('a@b.test');
    expect(extractAuthEmail('tenant.create', { email: 'a@b.test' })).toBeNull();
    expect(extractAuthEmail('auth.login', { email: 'x'.repeat(400) })?.length).toBe(255);
    expect(extractAuthEmail('auth.login', {})).toBeNull();
  });
});

describe('Activity log - ListActivityLogsUseCase', () => {
  let store: FakeStore;
  let repo: FakeActivityLogRepository;
  let useCase: ListActivityLogsUseCase;

  beforeEach(async () => {
    store = createFakeStore();
    store.tenants.set(TENANT_A, fakeTenant(TENANT_A, 'A Academy', 'a-academy'));
    store.tenants.set(TENANT_B, fakeTenant(TENANT_B, 'B Academy', 'b-academy'));
    repo = new FakeActivityLogRepository(store);
    useCase = new ListActivityLogsUseCase(repo as any);

    await repo.create(baseEntry());
    await repo.create(baseEntry({ tenantId: TENANT_B, role: 'teacher', action: 'invoice.create', status: 'failed', statusCode: 409 }));
    await repo.create(baseEntry({ tenantId: TENANT_B, role: 'super_admin', action: 'tenant.update_status' }));
    await repo.create(baseEntry({ tenantId: null, role: null, userId: null, action: 'auth.login', status: 'failed', statusCode: 401 }));
  });

  it('tanpa filter: semua log tampil, yang terbaru duluan, lengkap dengan info tenant', async () => {
    const result = await useCase.execute({});

    expect(result.items).toHaveLength(4);
    expect(result.items[0]!.action).toBe('auth.login');
    expect(result.items[3]!.tenantName).toBe('A Academy');
    expect(result.pagination).toEqual({ currentPage: 1, totalPages: 1, totalItems: 4, limit: 20 });
  });

  it('filter tenant', async () => {
    const result = await useCase.execute({ tenantId: TENANT_B });

    expect(result.items).toHaveLength(2);
    expect(result.items.every((log) => log.tenantId === TENANT_B)).toBe(true);
  });

  it('filter role', async () => {
    const result = await useCase.execute({ role: 'teacher' });

    expect(result.items).toHaveLength(1);
    expect(result.items[0]!.action).toBe('invoice.create');
  });

  it('filter status', async () => {
    const result = await useCase.execute({ status: 'failed' });

    expect(result.items.map((log) => log.action).sort()).toEqual(['auth.login', 'invoice.create']);
  });

  it('kombinasi filter tenant + status', async () => {
    const result = await useCase.execute({ tenantId: TENANT_B, status: 'success' });

    expect(result.items).toHaveLength(1);
    expect(result.items[0]!.role).toBe('super_admin');
  });

  it('pagination: totalPages dihitung dari limit dan limit dibatasi maksimal 100', async () => {
    const page2 = await useCase.execute({ page: 2, limit: 3 });
    expect(page2.items).toHaveLength(1);
    expect(page2.pagination).toEqual({ currentPage: 2, totalPages: 2, totalItems: 4, limit: 3 });

    const capped = await useCase.execute({ limit: 5000 });
    expect(capped.pagination.limit).toBe(100);
  });
});

describe('Activity log - validasi query', () => {
  it('nerima filter valid dan menolak role/status/tenantId yang gak valid', () => {
    expect(
      listActivityLogsQuerySchema.parse({ tenantId: TENANT_A, role: 'teacher', status: 'failed', page: '2', limit: '10' })
    ).toEqual({ tenantId: TENANT_A, role: 'teacher', status: 'failed', page: 2, limit: 10 });

    expect(() => listActivityLogsQuerySchema.parse({ role: 'hacker' })).toThrow();
    expect(() => listActivityLogsQuerySchema.parse({ status: 'gagal' })).toThrow();
    expect(() => listActivityLogsQuerySchema.parse({ tenantId: 'ngasal' })).toThrow();
  });
});

describe('Activity log - ActivityLogService', () => {
  it('gagal nyimpen log gak boleh ngelempar error ke request yang lagi jalan', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const service = new ActivityLogService({
      create: async () => {
        throw new Error('db mati');
      },
    });

    await expect(service.record(baseEntry())).resolves.toBeUndefined();
    expect(errorSpy).toHaveBeenCalled();
    errorSpy.mockRestore();
  });
});

describe('Activity log - middleware pencatat request', () => {
  let server: Server;
  let baseUrl: string;
  let recorded: CreateActivityLogInput[];

  const settle = () => new Promise((resolve) => setTimeout(resolve, 40));

  beforeEach(async () => {
    recorded = [];
    const app = express();
    app.use(express.json());
    app.use(
      createActivityLogMiddleware({
        record: async (entry) => {
          recorded.push(entry);
        },
      })
    );
    app.use((req, _res, next) => {
      const role = req.headers['x-test-role'];
      if (role === 'super_admin') {
        req.user = { id: SUPER_ADMIN, name: 'Joshua', email: 'joshua@lumeno.test', tenantId: TENANT_B, tenantSlug: 'hq', role: 'super_admin' };
      }
      if (role === 'tenant_admin') {
        req.user = { id: ADMIN_A, name: 'Budi', email: 'budi@a.test', tenantId: TENANT_A, tenantSlug: 'a-academy', role: 'tenant_admin' };
      }
      next();
    });

    app.post('/api/tenants', (_req, res) => {
      res.status(201).json({ success: true, message: 'Berhasil mendaftarkan tenant baru', data: { tenant: { id: TENANT_A } } });
    });
    app.patch('/api/tenants/:tenantId/status', (_req, res) => {
      res.status(200).json({ success: true, message: 'Status tenant berhasil diubah menjadi SUSPENDED' });
    });
    app.post('/api/auth/login', (req, res) => {
      if (req.body?.password === 'benar') {
        setActivityActor(res, { id: ADMIN_A, name: 'Budi', email: 'budi@a.test', role: 'tenant_admin', tenantId: TENANT_A });
        res.status(200).json({ success: true, message: 'Login berhasil' });
        return;
      }
      res.status(401).json({ success: false, message: 'Email atau password salah' });
    });
    app.patch('/api/invoices/:invoiceId/mark-paid', (_req, res) => {
      res.status(200).json({ success: true, message: 'Invoice lunas', data: { id: 'inv', tenantId: TENANT_A } });
    });
    app.get('/api/tenants', (_req, res) => {
      res.status(200).json({ success: true });
    });
    app.get('/api/rahasia', (_req, res) => {
      res.status(403).json({ success: false, message: 'Akses ditolak' });
    });
    app.post('/api/meledak', (_req, res) => {
      res.status(500).json({ success: false, message: 'Terjadi kesalahan pada server' });
    });
    app.get('/uploads/logo.png', (_req, res) => {
      res.status(200).send('x');
    });

    await new Promise<void>((resolve) => {
      server = app.listen(0, '127.0.0.1', () => resolve());
    });
    baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });

  afterEach(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  const call = async (method: string, path: string, options: { role?: string; body?: unknown } = {}) => {
    const headers: Record<string, string> = { 'content-type': 'application/json', 'user-agent': 'vitest-agent' };
    if (options.role) headers['x-test-role'] = options.role;
    const init: RequestInit = { method, headers };
    if (options.body !== undefined) init.body = JSON.stringify(options.body);
    const response = await fetch(`${baseUrl}${path}`, init);
    await response.text();
    await settle();
    return response;
  };

  it('aksi mutasi oleh super admin tercatat lengkap: aktor, aksi, tenant target, status, pesan', async () => {
    await call('PATCH', `/api/tenants/${TENANT_A}/status?x=1`, { role: 'super_admin', body: { status: 'SUSPENDED' } });

    expect(recorded).toHaveLength(1);
    expect(recorded[0]).toMatchObject({
      tenantId: TENANT_A,
      userId: SUPER_ADMIN,
      actorName: 'Joshua',
      actorEmail: 'joshua@lumeno.test',
      role: 'super_admin',
      action: 'tenant.update_status',
      method: 'PATCH',
      path: `/api/tenants/${TENANT_A}/status`,
      statusCode: 200,
      status: 'success',
      message: 'Status tenant berhasil diubah menjadi SUSPENDED',
      userAgent: 'vitest-agent',
    });
    expect(recorded[0]!.ipAddress).toBeTruthy();
  });

  it('aksi super admin ke invoice dikaitkan ke tenant pemilik invoice (dari respons), bukan tenant super admin', async () => {
    await call('PATCH', `/api/invoices/${TENANT_B}/mark-paid`, { role: 'super_admin' });

    expect(recorded).toHaveLength(1);
    expect(recorded[0]).toMatchObject({ action: 'invoice.mark_paid', tenantId: TENANT_A, role: 'super_admin' });
  });

  it('request GET yang sukses gak dicatat, biar log gak penuh noise', async () => {
    await call('GET', '/api/tenants', { role: 'super_admin' });

    expect(recorded).toHaveLength(0);
  });

  it('request GET yang ditolak (403) oleh user yang login tetap dicatat sebagai failed', async () => {
    await call('GET', '/api/rahasia', { role: 'tenant_admin' });

    expect(recorded).toHaveLength(1);
    expect(recorded[0]).toMatchObject({ tenantId: TENANT_A, role: 'tenant_admin', statusCode: 403, status: 'failed', message: 'Akses ditolak' });
  });

  it('response 5xx dicatat dengan status error', async () => {
    await call('POST', '/api/meledak', { role: 'super_admin' });

    expect(recorded).toHaveLength(1);
    expect(recorded[0]).toMatchObject({ statusCode: 500, status: 'error' });
  });

  it('pendaftaran tenant (belum login) dicatat dan tenant barunya diambil dari respons', async () => {
    await call('POST', '/api/tenants', { body: { name: 'A Academy', adminPassword: 'rahasia123' } });

    expect(recorded).toHaveLength(1);
    expect(recorded[0]).toMatchObject({ tenantId: TENANT_A, userId: null, role: null, action: 'tenant.create', status: 'success' });
    expect(JSON.stringify(recorded[0])).not.toContain('rahasia123');
  });

  it('login sukses: aktor diambil dari controller, login gagal: email percobaan dicatat tanpa password', async () => {
    await call('POST', '/api/auth/login', { body: { email: 'budi@a.test', password: 'benar' } });
    await call('POST', '/api/auth/login', { body: { email: 'budi@a.test', password: 'salah-banget' } });

    expect(recorded).toHaveLength(2);
    expect(recorded[0]).toMatchObject({
      action: 'auth.login',
      userId: ADMIN_A,
      role: 'tenant_admin',
      tenantId: TENANT_A,
      status: 'success',
    });
    expect(recorded[1]).toMatchObject({
      action: 'auth.login',
      userId: null,
      role: null,
      actorEmail: 'budi@a.test',
      statusCode: 401,
      status: 'failed',
    });
    expect(JSON.stringify(recorded)).not.toContain('salah-banget');
    expect(JSON.stringify(recorded)).not.toContain('"benar"');
  });

  it('request anonim ke route gak dikenal gak dicatat (cegah log dibanjiri)', async () => {
    await call('POST', '/api/route-ngasal', { body: {} });
    await call('GET', '/api/rahasia');

    expect(recorded).toHaveLength(0);
  });

  it('path di luar /api (file statis) gak dicatat', async () => {
    await call('GET', '/uploads/logo.png');

    expect(recorded).toHaveLength(0);
  });
});
