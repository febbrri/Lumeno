import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import type { AddressInfo } from 'net';
import type { Server } from 'http';
import tenantRoutes from '@/presentation/routes/tenantRoutes';
import planRoutes from '@/presentation/routes/planRoutes';
import invoiceRoutes from '@/presentation/routes/invoiceRoutes';
import profileRoutes from '@/presentation/routes/profileRoutes';
import { signAuthToken } from '@/presentation/middleware/authMiddleware';

const UUID = '8d6e2f3a-1b4c-4d5e-9f60-718293a4b5c6';

describe('Guard route Super Admin', () => {
  let server: Server;
  let baseUrl: string;

  const tokenFor = (role: 'super_admin' | 'tenant_admin' | 'teacher' | 'student') =>
    signAuthToken({ id: `user-${role}`, name: role, email: `${role}@test.id`, tenantId: null, tenantSlug: null, role });

  beforeAll(async () => {
    const app = express();
    app.use(express.json());
    app.use('/api/tenants', tenantRoutes);
    app.use('/api/plans', planRoutes);
    app.use('/api/invoices', invoiceRoutes);
    app.use('/api/profile', profileRoutes);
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

  const call = (method: string, path: string, options: { role?: Parameters<typeof tokenFor>[0]; body?: unknown } = {}) => {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (options.role) headers.Authorization = `Bearer ${tokenFor(options.role)}`;
    const init: RequestInit = { method, headers };
    if (options.body !== undefined) init.body = JSON.stringify(options.body);
    return fetch(`${baseUrl}${path}`, init);
  };

  const superAdminOnly: Array<[string, string]> = [
    ['POST', '/api/tenants'],
    ['GET', `/api/tenants/${UUID}/detail`],
    ['PATCH', `/api/plans/${UUID}`],
    ['PATCH', `/api/plans/${UUID}/status`],
    ['GET', '/api/plans'],
    ['GET', '/api/invoices'],
  ];

  it.each(superAdminOnly)('%s %s tanpa token -> 401', async (method, path) => {
    expect((await call(method, path)).status).toBe(401);
  });

  it.each(superAdminOnly)('%s %s oleh tenant_admin -> 403', async (method, path) => {
    expect((await call(method, path, { role: 'tenant_admin' })).status).toBe(403);
  });

  it.each(superAdminOnly)('%s %s oleh student -> 403', async (method, path) => {
    expect((await call(method, path, { role: 'student' })).status).toBe(403);
  });

  it('POST /api/tenants oleh super admin lolos guard dan masuk ke validasi input', async () => {
    const response = await call('POST', '/api/tenants', { role: 'super_admin', body: {} });
    expect(response.status).toBe(400);
  });

  it('PATCH /api/plans/:id oleh super admin dengan body kosong -> 400 validasi', async () => {
    const response = await call('PATCH', `/api/plans/${UUID}`, { role: 'super_admin', body: {} });
    expect(response.status).toBe(400);
  });

  it('PATCH /api/plans/:id/status dengan status di luar daftar -> 400 validasi', async () => {
    const response = await call('PATCH', `/api/plans/${UUID}/status`, { role: 'super_admin', body: { status: 'deleted' } });
    expect(response.status).toBe(400);
  });

  it('endpoint cek slug tetap publik (dipakai validasi real-time form)', async () => {
    const response = await call('GET', '/api/tenants/check-slug?slug=ab');
    expect(response.status).not.toBe(401);
    expect(response.status).not.toBe(403);
  });

  describe('endpoint profil milik sendiri', () => {
    it('semua butuh login', async () => {
      expect((await call('GET', '/api/profile')).status).toBe(401);
      expect((await call('PATCH', '/api/profile', { body: { name: 'Baru' } })).status).toBe(401);
      expect((await call('PATCH', '/api/profile/password', { body: {} })).status).toBe(401);
    });

    it('ganti password dengan password lemah ditolak sebelum menyentuh database', async () => {
      const response = await call('PATCH', '/api/profile/password', {
        role: 'super_admin',
        body: { currentPassword: 'x', newPassword: 'lemah', confirmPassword: 'lemah' },
      });
      expect(response.status).toBe(400);
    });

    it('ubah profil dengan nama kosong ditolak', async () => {
      const response = await call('PATCH', '/api/profile', { role: 'super_admin', body: { name: '  ' } });
      expect(response.status).toBe(400);
    });
  });
});
