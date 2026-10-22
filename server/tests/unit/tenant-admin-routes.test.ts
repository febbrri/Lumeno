import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import type { AddressInfo } from 'net';
import type { Server } from 'http';

vi.mock('@/infrastructure/redis/authCache', async (importOriginal) => {
  const original = await importOriginal<typeof import('@/infrastructure/redis/authCache')>();
  return {
    ...original,
    tenantStatusCache: { ...original.tenantStatusCache, resolve: async () => 'ACTIVE' },
    sessionRevocation: { ...original.sessionRevocation, getRevokedBefore: async () => null, revokeAll: async () => undefined },
  };
});

import tenantRoutes from '@/presentation/routes/tenantRoutes';
import uploadRoutes from '@/presentation/routes/uploadRoutes';
import invoiceRoutes from '@/presentation/routes/invoiceRoutes';
import { signAuthToken } from '@/presentation/middleware/authMiddleware';

const TENANT_A = '8d6e2f3a-1b4c-4d5e-9f60-718293a4b5c6';
const TENANT_B = '9d6e2f3a-1b4c-4d5e-9f60-718293a4b5c6';
const SOME_ID = 'ad6e2f3a-1b4c-4d5e-9f60-718293a4b5c6';

type Role = 'super_admin' | 'tenant_admin' | 'teacher' | 'student';

describe('Isolasi & hak akses route Tenant Admin', () => {
  let server: Server;
  let baseUrl: string;

  const tokenFor = (role: Role, tenantId: string | null) =>
    signAuthToken({ id: `user-${role}-${tenantId ?? 'none'}`, name: role, email: `${role}@test.id`, tenantId, tenantSlug: null, role });

  beforeAll(async () => {
    const app = express();
    app.use(express.json());
    app.use('/api/tenants', tenantRoutes);
    app.use('/api/uploads', uploadRoutes);
    app.use('/api/invoices', invoiceRoutes);
    app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
      const status = err.name === 'ZodError' ? 400 : err.statusCode || 400;
      res.status(status).json({ success: false, message: err.message });
    });

    await new Promise<void>((resolve) => {
      server = app.listen(0, '127.0.0.1', () => resolve());
    });
    baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });

  afterAll(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  const call = (method: string, path: string, who?: { role: Role; tenantId: string | null }, body?: unknown) => {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (who) headers.Authorization = `Bearer ${tokenFor(who.role, who.tenantId)}`;
    const init: RequestInit = { method, headers };
    if (body !== undefined) init.body = JSON.stringify(body);
    return fetch(`${baseUrl}${path}`, init);
  };

  const scoped = (tenantId: string): Array<[string, string]> => [
    ['GET', `/api/tenants/${tenantId}/users`],
    ['POST', `/api/tenants/${tenantId}/users`],
    ['GET', `/api/tenants/${tenantId}/users/${SOME_ID}`],
    ['PATCH', `/api/tenants/${tenantId}/users/${SOME_ID}`],
    ['PATCH', `/api/tenants/${tenantId}/users/${SOME_ID}/status`],
    ['POST', `/api/tenants/${tenantId}/users/${SOME_ID}/reset-password`],
    ['GET', `/api/tenants/${tenantId}/enrollments`],
    ['POST', `/api/tenants/${tenantId}/enrollments`],
    ['GET', `/api/tenants/${tenantId}/courses`],
    ['POST', `/api/tenants/${tenantId}/courses`],
    ['GET', `/api/tenants/${tenantId}/courses/catalog`],
    ['GET', `/api/tenants/${tenantId}/courses/${SOME_ID}`],
    ['GET', `/api/tenants/${tenantId}/courses/${SOME_ID}/enrollments`],
    ['GET', `/api/tenants/${tenantId}/dashboard`],
    ['GET', `/api/tenants/${tenantId}/enrollments/${SOME_ID}`],
    ['PATCH', `/api/tenants/${tenantId}/enrollments/${SOME_ID}`],
    ['POST', `/api/tenants/${tenantId}/enrollments/${SOME_ID}/transfer-mentor`],
    ['PATCH', `/api/tenants/${tenantId}/enrollments/${SOME_ID}/status`],
    ['GET', `/api/tenants/${tenantId}/classes`],
    ['POST', `/api/tenants/${tenantId}/classes`],
    ['GET', `/api/tenants/${tenantId}/classes/${SOME_ID}`],
    ['PATCH', `/api/tenants/${tenantId}/classes/${SOME_ID}`],
    ['GET', `/api/tenants/${tenantId}/classes/${SOME_ID}/mentors`],
    ['POST', `/api/tenants/${tenantId}/classes/${SOME_ID}/mentors`],
    ['DELETE', `/api/tenants/${tenantId}/classes/${SOME_ID}/mentors/${SOME_ID}`],
    ['GET', `/api/tenants/${tenantId}/classes/${SOME_ID}/students`],
    ['POST', `/api/tenants/${tenantId}/classes/${SOME_ID}/students/bulk-enroll`],
    ['POST', `/api/tenants/${tenantId}/classes/${SOME_ID}/students/bulk-kick`],
    ['GET', `/api/tenants/${tenantId}/classes/${SOME_ID}/milestones`],
    ['POST', `/api/tenants/${tenantId}/classes/${SOME_ID}/milestones`],
    ['PUT', `/api/tenants/${tenantId}/classes/${SOME_ID}/milestones/order`],
    ['PATCH', `/api/tenants/${tenantId}/classes/${SOME_ID}/milestones/${SOME_ID}`],
    ['DELETE', `/api/tenants/${tenantId}/classes/${SOME_ID}/milestones/${SOME_ID}`],
    ['GET', `/api/tenants/${tenantId}/invoices`],
    ['GET', `/api/tenants/${tenantId}/detail`],
    ['PATCH', `/api/tenants/${tenantId}`],
  ];

  describe('endpoint milik satu tenant', () => {
    it.each(scoped(TENANT_A))('%s %s tanpa token -> 401', async (method, path) => {
      expect((await call(method, path)).status).toBe(401);
    });

    it.each(scoped(TENANT_A))('%s %s oleh teacher tenant yang sama -> 403', async (method, path) => {
      expect((await call(method, path, { role: 'teacher', tenantId: TENANT_A })).status).toBe(403);
    });

    it.each(scoped(TENANT_A))('%s %s oleh student tenant yang sama -> 403', async (method, path) => {
      expect((await call(method, path, { role: 'student', tenantId: TENANT_A })).status).toBe(403);
    });

    it.each(scoped(TENANT_B))('%s %s oleh tenant_admin tenant LAIN -> 403', async (method, path) => {
      expect((await call(method, path, { role: 'tenant_admin', tenantId: TENANT_A })).status).toBe(403);
    });

    it.each(scoped(TENANT_A))('%s %s oleh tenant_admin tanpa tenant -> 403', async (method, path) => {
      expect((await call(method, path, { role: 'tenant_admin', tenantId: null })).status).toBe(403);
    });

    it.each(scoped(TENANT_A))('%s %s oleh tenant_admin tenant sendiri lolos guard (tidak 401/403)', async (method, path) => {
      const status = (await call(method, path, { role: 'tenant_admin', tenantId: TENANT_A })).status;
      expect([401, 403]).not.toContain(status);
    });

    it.each(scoped(TENANT_B))('%s %s oleh super_admin lolos guard untuk tenant mana pun', async (method, path) => {
      const status = (await call(method, path, { role: 'super_admin', tenantId: null })).status;
      expect([401, 403]).not.toContain(status);
    });
  });

  describe('isolasi tidak bisa dibypass lewat body atau query', () => {
    it('tenantId palsu di body tidak mengalahkan tenantId di URL', async () => {
      const response = await call('GET', `/api/tenants/${TENANT_B}/users`, { role: 'tenant_admin', tenantId: TENANT_A });
      expect(response.status).toBe(403);

      const withBody = await call('POST', `/api/tenants/${TENANT_B}/users`, { role: 'tenant_admin', tenantId: TENANT_A }, { tenantId: TENANT_A });
      expect(withBody.status).toBe(403);
    });

    it('tenantId palsu di query tidak mengalahkan tenantId di URL', async () => {
      const response = await call('GET', `/api/tenants/${TENANT_B}/enrollments?tenantId=${TENANT_A}`, { role: 'tenant_admin', tenantId: TENANT_A });
      expect(response.status).toBe(403);
    });
  });

  describe('validasi input berjalan sebelum menyentuh database', () => {
    const asAdmin = { role: 'tenant_admin' as Role, tenantId: TENANT_A };

    it('buat user dengan body kosong / password lemah / role ngawur -> 400', async () => {
      expect((await call('POST', `/api/tenants/${TENANT_A}/users`, asAdmin, {})).status).toBe(400);
      expect(
        (await call('POST', `/api/tenants/${TENANT_A}/users`, asAdmin, { name: 'Siswa', email: 'a@b.id', password: 'lemah', role: 'student' })).status
      ).toBe(400);
      expect(
        (await call('POST', `/api/tenants/${TENANT_A}/users`, asAdmin, { name: 'Siswa', email: 'a@b.id', password: 'Rahasia123', role: 'super_admin' })).status
      ).toBe(400);
    });

    it('filter list dengan nilai tidak dikenal -> 400', async () => {
      expect((await call('GET', `/api/tenants/${TENANT_A}/users?group=admins`, asAdmin)).status).toBe(400);
      expect((await call('GET', `/api/tenants/${TENANT_A}/enrollments?status=pending`, asAdmin)).status).toBe(400);
    });

    it('enrollment tanpa mentor / dengan id bukan UUID -> 400', async () => {
      expect((await call('POST', `/api/tenants/${TENANT_A}/enrollments`, asAdmin, { studentId: SOME_ID, courseId: SOME_ID })).status).toBe(400);
      expect((await call('POST', `/api/tenants/${TENANT_A}/enrollments`, asAdmin, { studentId: 'x', courseId: SOME_ID, mentorId: SOME_ID })).status).toBe(400);
    });

    it('ubah status user dengan nilai di luar active/inactive -> 400', async () => {
      expect((await call('PATCH', `/api/tenants/${TENANT_A}/users/${SOME_ID}/status`, asAdmin, { status: 'banned' })).status).toBe(400);
    });

    it('identitas lembaga: logoUrl harus http(s), update kosong ditolak', async () => {
      expect((await call('PATCH', `/api/tenants/${TENANT_A}`, asAdmin, { logoUrl: 'javascript:alert(1)' })).status).toBe(400);
      expect((await call('PATCH', `/api/tenants/${TENANT_A}`, asAdmin, {})).status).toBe(400);
    });
  });

  describe('validasi input kelas, enrollment record, dan course berjalan sebelum menyentuh database', () => {
    const asAdmin = { role: 'tenant_admin' as Role, tenantId: TENANT_A };
    const base = `/api/tenants/${TENANT_A}`;

    it('buat kelas: body kosong, course bukan UUID, atau mentor terlalu banyak -> 400', async () => {
      expect((await call('POST', `${base}/classes`, asAdmin, {})).status).toBe(400);
      expect((await call('POST', `${base}/classes`, asAdmin, { name: 'Batch', courseId: 'x' })).status).toBe(400);
      expect(
        (await call('POST', `${base}/classes`, asAdmin, { name: 'Batch', courseId: SOME_ID, mentorIds: Array.from({ length: 21 }, () => SOME_ID) })).status
      ).toBe(400);
    });

    it('update kelas: body kosong atau status di luar daftar -> 400', async () => {
      expect((await call('PATCH', `${base}/classes/${SOME_ID}`, asAdmin, {})).status).toBe(400);
      expect((await call('PATCH', `${base}/classes/${SOME_ID}`, asAdmin, { status: 'archived' })).status).toBe(400);
    });

    it('bulk enroll/kick: array kosong, bukan UUID, atau lebih dari 200 -> 400', async () => {
      for (const action of ['bulk-enroll', 'bulk-kick']) {
        const path = `${base}/classes/${SOME_ID}/students/${action}`;
        expect((await call('POST', path, asAdmin, { studentIds: [] })).status).toBe(400);
        expect((await call('POST', path, asAdmin, { studentIds: ['x'] })).status).toBe(400);
        expect((await call('POST', path, asAdmin, { studentIds: Array.from({ length: 201 }, () => SOME_ID) })).status).toBe(400);
      }
    });

    it('milestone: judul kosong, body update kosong, dan urutan bukan array UUID -> 400', async () => {
      expect((await call('POST', `${base}/classes/${SOME_ID}/milestones`, asAdmin, { title: ' ' })).status).toBe(400);
      expect((await call('PATCH', `${base}/classes/${SOME_ID}/milestones/${SOME_ID}`, asAdmin, {})).status).toBe(400);
      expect((await call('PUT', `${base}/classes/${SOME_ID}/milestones/order`, asAdmin, { milestoneIds: ['x'] })).status).toBe(400);
    });

    it('enrollment record: tanggal tidak valid, body kosong, mentor bukan UUID, status asing -> 400', async () => {
      expect((await call('PATCH', `${base}/enrollments/${SOME_ID}`, asAdmin, {})).status).toBe(400);
      expect((await call('PATCH', `${base}/enrollments/${SOME_ID}`, asAdmin, { endDate: 'kemarin sore' })).status).toBe(400);
      expect((await call('POST', `${base}/enrollments/${SOME_ID}/transfer-mentor`, asAdmin, { mentorId: 'x' })).status).toBe(400);
      expect((await call('PATCH', `${base}/enrollments/${SOME_ID}/status`, asAdmin, { status: 'paused' })).status).toBe(400);
    });

    it('filter query yang tidak dikenal -> 400', async () => {
      expect((await call('GET', `${base}/classes?status=archived`, asAdmin)).status).toBe(400);
      expect((await call('GET', `${base}/classes/${SOME_ID}/students?status=pending`, asAdmin)).status).toBe(400);
      expect((await call('GET', `${base}/courses/${SOME_ID}/enrollments?status=pending`, asAdmin)).status).toBe(400);
    });

    it('daftarkan course: strapiCourseId yang berusaha menyusupkan path ditolak', async () => {
      expect((await call('POST', `${base}/courses`, asAdmin, { strapiCourseId: '../admin' })).status).toBe(400);
      expect((await call('POST', `${base}/courses`, asAdmin, {})).status).toBe(400);
    });

    it('Strapi belum dikonfigurasi: katalog dan pendaftaran course -> 503 yang jelas, bukan 500 atau data kosong', async () => {
      const catalog = await call('GET', `${base}/courses/catalog`, asAdmin);
      expect(catalog.status).toBe(503);
      expect((await catalog.json()).message).toContain('STRAPI_URL');

      expect((await call('POST', `${base}/courses`, asAdmin, { strapiCourseId: 'doc-abc' })).status).toBe(503);
    });
  });

  describe('hak yang tetap khusus super admin', () => {
    it('tenant_admin tidak bisa membuat tenant baru atau mengubah status tenant (suspend)', async () => {
      const asAdmin = { role: 'tenant_admin' as Role, tenantId: TENANT_A };
      expect((await call('POST', '/api/tenants', asAdmin, {})).status).toBe(403);
      expect((await call('PATCH', `/api/tenants/${TENANT_A}/status`, asAdmin, { status: 'SUSPENDED' })).status).toBe(403);
      expect((await call('POST', `/api/tenants/${TENANT_B}/storage/reserve`, asAdmin, { additionalMb: 1 })).status).toBe(403);
    });

    it('jalur lama POST /staff tetap hanya untuk tenant sendiri', async () => {
      expect((await call('POST', `/api/tenants/${TENANT_B}/staff`, { role: 'tenant_admin', tenantId: TENANT_A }, {})).status).toBe(403);
      expect((await call('POST', `/api/tenants/${TENANT_A}/staff`, { role: 'teacher', tenantId: TENANT_A }, {})).status).toBe(403);
    });

    it('daftar invoice global tetap super_admin only; invoice tenant sendiri lolos guard', async () => {
      expect((await call('GET', '/api/invoices', { role: 'tenant_admin', tenantId: TENANT_A })).status).toBe(403);
      expect((await call('POST', '/api/invoices', { role: 'tenant_admin', tenantId: TENANT_A }, { tenantId: TENANT_A })).status).toBe(403);
      expect((await call('PATCH', `/api/invoices/${SOME_ID}/mark-paid`, { role: 'tenant_admin', tenantId: TENANT_A })).status).toBe(403);
    });

    it('list tenant (master tenants) tetap super_admin only', async () => {
      expect((await call('GET', '/api/tenants', { role: 'tenant_admin', tenantId: TENANT_A })).status).toBe(403);
    });
  });

  describe('upload logo', () => {
    it('student dan teacher ditolak, tanpa token ditolak', async () => {
      expect((await call('POST', '/api/uploads/logo')).status).toBe(401);
      expect((await call('POST', '/api/uploads/logo', { role: 'teacher', tenantId: TENANT_A })).status).toBe(403);
      expect((await call('POST', '/api/uploads/logo', { role: 'student', tenantId: TENANT_A })).status).toBe(403);
    });

    it('tenant_admin dan super_admin lolos guard (error 400 karena tidak ada file, bukan 401/403)', async () => {
      const admin = await call('POST', '/api/uploads/logo', { role: 'tenant_admin', tenantId: TENANT_A });
      expect(admin.status).toBe(400);
      const superAdmin = await call('POST', '/api/uploads/logo', { role: 'super_admin', tenantId: null });
      expect(superAdmin.status).toBe(400);
    });
  });
});
