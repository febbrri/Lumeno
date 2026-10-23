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
import { signAuthToken } from '@/presentation/middleware/authMiddleware';

const TENANT_A = '8d6e2f3a-1b4c-4d5e-9f60-718293a4b5c6';
const TENANT_B = '9d6e2f3a-1b4c-4d5e-9f60-718293a4b5c6';
const ID = 'ad6e2f3a-1b4c-4d5e-9f60-718293a4b5c6';
const CID = 'abc123XYZ';

type Role = 'super_admin' | 'tenant_admin' | 'curriculum' | 'teacher' | 'student';
const ALL: Role[] = ['super_admin', 'tenant_admin', 'curriculum', 'teacher', 'student'];
const except = (...roles: Role[]) => ALL.filter((r) => !roles.includes(r));

interface Endpoint {
  method: string;
  path: (t: string) => string;
  denied: Role[];
  badBody?: unknown;
  passStatus?: number;
}

const base = (t: string) => `/api/tenants/${t}`;
const AUTHOR_DENIED: Role[] = ['teacher', 'student'];

const endpoints: Endpoint[] = [
  { method: 'GET', path: (t) => `${base(t)}/curriculum/courses`, denied: ['student'], passStatus: 0 },
  { method: 'POST', path: (t) => `${base(t)}/curriculum/courses`, denied: AUTHOR_DENIED, badBody: {} },
  { method: 'GET', path: (t) => `${base(t)}/curriculum/courses/${ID}`, denied: ['student'], passStatus: 0 },
  { method: 'PATCH', path: (t) => `${base(t)}/curriculum/courses/${ID}`, denied: AUTHOR_DENIED, badBody: {} },
  { method: 'PATCH', path: (t) => `${base(t)}/curriculum/courses/${ID}/status`, denied: AUTHOR_DENIED, badBody: { status: 'x' } },
  { method: 'GET', path: (t) => `${base(t)}/curriculum/courses/${ID}/syllabus`, denied: AUTHOR_DENIED, passStatus: 0 },
  { method: 'PUT', path: (t) => `${base(t)}/curriculum/courses/${ID}/syllabus/order`, denied: AUTHOR_DENIED, badBody: {} },
  { method: 'POST', path: (t) => `${base(t)}/curriculum/courses/${ID}/modules`, denied: AUTHOR_DENIED, badBody: {} },
  { method: 'PATCH', path: (t) => `${base(t)}/curriculum/courses/${ID}/modules/${CID}`, denied: AUTHOR_DENIED, badBody: {} },
  { method: 'DELETE', path: (t) => `${base(t)}/curriculum/courses/${ID}/modules/${CID}`, denied: AUTHOR_DENIED, passStatus: 0 },
  { method: 'POST', path: (t) => `${base(t)}/curriculum/courses/${ID}/modules/${CID}/lessons`, denied: AUTHOR_DENIED, badBody: {} },
  { method: 'GET', path: (t) => `${base(t)}/curriculum/courses/${ID}/lessons/${CID}`, denied: AUTHOR_DENIED, passStatus: 0 },
  { method: 'PATCH', path: (t) => `${base(t)}/curriculum/courses/${ID}/lessons/${CID}`, denied: AUTHOR_DENIED, badBody: {} },
  { method: 'DELETE', path: (t) => `${base(t)}/curriculum/courses/${ID}/lessons/${CID}`, denied: AUTHOR_DENIED, passStatus: 0 },
  { method: 'GET', path: (t) => `${base(t)}/curriculum/courses/${ID}/grading-rules`, denied: AUTHOR_DENIED, passStatus: 0 },
  { method: 'PUT', path: (t) => `${base(t)}/curriculum/courses/${ID}/grading-rules`, denied: AUTHOR_DENIED, badBody: { preset: 'tidak-ada' } },
  { method: 'GET', path: (t) => `${base(t)}/curriculum/courses/${ID}/usage`, denied: AUTHOR_DENIED, passStatus: 0 },

  { method: 'GET', path: (t) => `${base(t)}/teacher/overview`, denied: ['student', 'curriculum'], passStatus: 0 },
  { method: 'GET', path: (t) => `${base(t)}/teacher/classes`, denied: ['student', 'curriculum'], passStatus: 0 },
  { method: 'GET', path: (t) => `${base(t)}/teacher/classes/${ID}`, denied: ['student', 'curriculum'], passStatus: 0 },
  { method: 'GET', path: (t) => `${base(t)}/teacher/individual-students`, denied: ['student', 'curriculum'], passStatus: 0 },
  { method: 'GET', path: (t) => `${base(t)}/teacher/enrollments/${ID}`, denied: ['student', 'curriculum'], passStatus: 0 },
  { method: 'GET', path: (t) => `${base(t)}/teacher/submissions`, denied: ['student', 'curriculum'], passStatus: 0 },
  { method: 'GET', path: (t) => `${base(t)}/teacher/submissions/${ID}`, denied: ['student', 'curriculum'], passStatus: 0 },
  { method: 'PUT', path: (t) => `${base(t)}/teacher/submissions/${ID}/grade`, denied: ['student', 'curriculum', 'super_admin'], badBody: { score: 'sepuluh' } },
  { method: 'GET', path: (t) => `${base(t)}/teacher/enrollments/${ID}/report`, denied: ['student', 'curriculum'], passStatus: 0 },
  { method: 'PUT', path: (t) => `${base(t)}/teacher/enrollments/${ID}/report`, denied: ['student', 'curriculum', 'super_admin'], badBody: { mentorNotes: 123 } },
  { method: 'POST', path: (t) => `${base(t)}/teacher/enrollments/${ID}/report/publish`, denied: ['student', 'curriculum', 'super_admin'], badBody: { skillOverrides: 'x' } },
  { method: 'POST', path: (t) => `${base(t)}/teacher/students/${ID}/message`, denied: ['student', 'curriculum', 'super_admin'], badBody: {} },

  { method: 'GET', path: (t) => `${base(t)}/student/overview`, denied: except('student'), passStatus: 0 },
  { method: 'GET', path: (t) => `${base(t)}/student/reports`, denied: except('student'), passStatus: 0 },
  { method: 'GET', path: (t) => `${base(t)}/student/students/${ID}/overview`, denied: ['super_admin', 'curriculum', 'student'], passStatus: 0 },
  { method: 'GET', path: (t) => `${base(t)}/student/students/${ID}/reports`, denied: ['super_admin', 'curriculum', 'student'], passStatus: 0 },
  { method: 'GET', path: (t) => `${base(t)}/student/enrollments/${ID}/room`, denied: ['curriculum'], passStatus: 0 },
  { method: 'GET', path: (t) => `${base(t)}/student/enrollments/${ID}/lessons/${CID}`, denied: ['curriculum'], passStatus: 0 },
  { method: 'POST', path: (t) => `${base(t)}/student/enrollments/${ID}/lessons/${CID}/complete`, denied: except('student'), passStatus: 0 },
  { method: 'POST', path: (t) => `${base(t)}/student/enrollments/${ID}/lessons/${CID}/quiz`, denied: except('student'), badBody: {} },
  { method: 'PUT', path: (t) => `${base(t)}/student/enrollments/${ID}/lessons/${CID}/submission`, denied: except('student'), badBody: { url: 123 } },
  { method: 'GET', path: (t) => `${base(t)}/student/enrollments/${ID}/grades`, denied: ['curriculum'], passStatus: 0 },
  { method: 'GET', path: (t) => `${base(t)}/student/enrollments/${ID}/report`, denied: ['curriculum'], passStatus: 0 },

  { method: 'PUT', path: (t) => `${base(t)}/classes/${ID}/grading-style`, denied: ['curriculum', 'teacher', 'student'], badBody: { gradingStyle: 'ngawur' } },
  { method: 'PUT', path: (t) => `${base(t)}/enrollments/${ID}/grading-style`, denied: ['curriculum', 'teacher', 'student'], badBody: { gradingStyle: 'ngawur' } },

  { method: 'POST', path: (t) => `${base(t)}/uploads/materials`, denied: AUTHOR_DENIED, badBody: {} },
  { method: 'POST', path: (t) => `${base(t)}/uploads/images`, denied: AUTHOR_DENIED, badBody: {} },
  { method: 'POST', path: (t) => `${base(t)}/uploads/submissions`, denied: except('student'), badBody: {} },
];

describe('Guard route Curriculum / Teacher / Student / File', () => {
  let server: Server;
  let baseUrl: string;

  const tokenFor = (role: Role, tenantId: string | null = TENANT_A) =>
    signAuthToken({ id: `user-${role}`, name: role, email: `${role}@test.id`, tenantId: role === 'super_admin' ? null : tenantId, tenantSlug: null, role });

  beforeAll(async () => {
    const app = express();
    app.use(express.json());
    app.use('/api/tenants', tenantRoutes);
    app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
      const status = err.name === 'ZodError' ? 400 : err.statusCode || 400;
      res.status(status).json({ success: false, message: err.message });
    });
    await new Promise<void>((resolve) => { server = app.listen(0, '127.0.0.1', () => resolve()); });
    baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });

  afterAll(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  const call = (method: string, path: string, token?: string, body?: unknown) => {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (token) headers.Authorization = `Bearer ${token}`;
    const init: RequestInit = { method, headers };
    if (body !== undefined && method !== 'GET') init.body = JSON.stringify(body);
    return fetch(`${baseUrl}${path}`, init);
  };

  const label = (e: Endpoint) => `${e.method} ${e.path(':tenantId').replace(base(':tenantId'), '')}`.replace(ID, ':id').replace(CID, ':cid');

  describe.each(endpoints.map((e) => [label(e), e] as const))('%s', (_name, e) => {
    it('tanpa token -> 401', async () => {
      expect((await call(e.method, e.path(TENANT_A), undefined, e.badBody ?? {})).status).toBe(401);
    });

    it('token tenant lain -> 403 untuk semua role tenant', async () => {
      for (const role of ALL.filter((r) => r !== 'super_admin')) {
        const res = await call(e.method, e.path(TENANT_B), tokenFor(role, TENANT_A), e.badBody ?? {});
        expect(res.status, `role ${role}`).toBe(403);
      }
    });

    it.each(e.denied)('role %s -> 403', async (role) => {
      expect((await call(e.method, e.path(TENANT_A), tokenFor(role), e.badBody ?? {})).status).toBe(403);
    });

    if (e.badBody !== undefined) {
      it('role yang berhak lolos guard lalu ditolak validasi input (400), bukan 401/403', async () => {
        for (const role of ALL.filter((r) => !e.denied.includes(r))) {
          const res = await call(e.method, e.path(TENANT_A), tokenFor(role), e.badBody);
          expect(res.status, `role ${role}`).toBe(400);
        }
      });
    }
  });

  it('ID bukan UUID di path ditolak 400 sebelum menyentuh database', async () => {
    expect((await call('GET', `${base(TENANT_A)}/student/enrollments/bukan-uuid/room`, tokenFor('student'))).status).toBe(400);
    expect((await call('GET', `${base(TENANT_A)}/teacher/classes/bukan-uuid`, tokenFor('teacher'))).status).toBe(400);
    expect((await call('GET', `${base(TENANT_A)}/teacher/submissions/bukan-uuid`, tokenFor('teacher'))).status).toBe(400);
    expect((await call('GET', `${base(TENANT_A)}/teacher/submissions?status=hapus`, tokenFor('teacher'))).status).toBe(400);
    expect((await call('GET', `${base(TENANT_A)}/student/students/bukan-uuid/overview`, tokenFor('teacher'))).status).toBe(400);
    expect((await call('GET', `${base(TENANT_A)}/student/students/bukan-uuid/reports`, tokenFor('tenant_admin'))).status).toBe(400);
  });

  it('ID konten dengan karakter berbahaya (path traversal ke Strapi) ditolak 400', async () => {
    const res = await call('DELETE', `${base(TENANT_A)}/curriculum/courses/${ID}/lessons/${encodeURIComponent('../admin')}`, tokenFor('curriculum'));
    expect(res.status).toBe(400);
  });

  it('unduhan file: tanpa token 401; kunci tidak valid / traversal -> 404 tanpa menyentuh disk', async () => {
    expect((await call('GET', `${base(TENANT_A)}/files/materials/abc.pdf`)).status).toBe(401);
    for (const role of ALL) {
      expect((await call('GET', `${base(TENANT_A)}/files/materials/abc.pdf`, tokenFor(role))).status, role).toBe(404);
      expect((await call('GET', `${base(TENANT_A)}/files/submissions/${ID}/..%2F..%2Fetc%2Fpasswd`, tokenFor(role))).status, role).toBe(404);
    }
    expect((await call('GET', `${base(TENANT_B)}/files/materials/abc.pdf`, tokenFor('student', TENANT_A))).status).toBe(403);
  });

  it('endpoint lama tetap terproteksi: /api/tenants/:id/courses masih khusus admin tenant', async () => {
    expect((await call('GET', `${base(TENANT_A)}/courses`, tokenFor('curriculum'))).status).toBe(403);
    expect((await call('GET', `${base(TENANT_A)}/courses`, tokenFor('teacher'))).status).toBe(403);
  });
});
