import { describe, it, expect, beforeEach } from 'vitest';
import bcrypt from 'bcrypt';
import { ListTenantUsersUseCase } from '@/application/use-cases/ListTenantUsersUseCase';
import { CreateTenantUserUseCase } from '@/application/use-cases/CreateTenantUserUseCase';
import { GetTenantUserUseCase } from '@/application/use-cases/GetTenantUserUseCase';
import { UpdateTenantUserUseCase } from '@/application/use-cases/UpdateTenantUserUseCase';
import { ResetTenantUserPasswordUseCase } from '@/application/use-cases/ResetTenantUserPasswordUseCase';
import { UpdateTenantUserStatusUseCase } from '@/application/use-cases/UpdateTenantUserStatusUseCase';
import { AuthenticateUserUseCase } from '@/application/use-cases/AuthenticateUserUseCase';
import { EntitlementService } from '@/application/services/EntitlementService';
import { likePattern } from '@/infrastructure/repositories/UserRepository';
import {
  createTenantUserSchema,
  listTenantUsersQuerySchema,
  resetTenantUserPasswordSchema,
  updateTenantUserSchema,
  updateTenantUserStatusSchema,
} from '@/presentation/dtos/TenantUserDTO';
import {
  createFakeStore,
  FakeActivityLogRepository,
  FakeClassRepository,
  FakeEnrollmentRepository,
  FakeEntitlementRepository,
  FakeTenantRepository,
  FakeUserRepository,
  seedFeature,
  seedPlan,
  seedPlanFeature,
  seedSubscription,
  type FakeStore,
  type FakeUserRecord,
} from '../helpers/fakeRepositories';

const A = 'tenant-a';
const B = 'tenant-b';

describe('Manajemen User Tenant Admin', () => {
  let store: FakeStore;
  let userRepo: FakeUserRepository;
  let tenantRepo: FakeTenantRepository;
  let enrollmentRepo: FakeEnrollmentRepository;
  let classRepo: FakeClassRepository;
  let activityRepo: FakeActivityLogRepository;
  let revoked: string[];
  const revoker = { revokeAll: async (userId: string) => void revoked.push(userId) };
  const noCache = { lookup: async () => ({ hit: null, slot: null }), store: async () => undefined, invalidateTenant: async () => undefined };

  const addUser = (id: string, tenantId: string, role: FakeUserRecord['role'], name: string, extra: Partial<FakeUserRecord> = {}) => {
    const record: FakeUserRecord = {
      id,
      tenantId,
      name,
      email: `${id}@test.id`,
      passwordHash: 'x',
      role,
      status: 'active',
      createdAt: new Date('2026-01-01'),
      ...extra,
    };
    store.usersByEmail.set(record.email, record);
    return record;
  };

  const addTenant = (id: string, name: string) =>
    store.tenants.set(id, { id, name, slug: id, logoUrl: null, description: null, status: 'ACTIVE', storageUsedMb: 0, createdAt: new Date() });

  beforeEach(() => {
    store = createFakeStore();
    userRepo = new FakeUserRepository(store);
    tenantRepo = new FakeTenantRepository(store);
    enrollmentRepo = new FakeEnrollmentRepository(store);
    classRepo = new FakeClassRepository(store);
    activityRepo = new FakeActivityLogRepository(store);
    revoked = [];

    addTenant(A, 'Bimbel A');
    addTenant(B, 'Bimbel B');
    addTenant('hq', 'Lumeno HQ');
    addUser('admin-a', A, 'tenant_admin', 'Budi Admin');
    addUser('guru-a', A, 'teacher', 'Citra Guru');
    addUser('siswa-1', A, 'student', 'Andi Siswa');
    addUser('siswa-2', A, 'student', 'Dewi Siswa', { status: 'inactive' });
    addUser('guru-b', B, 'teacher', 'Guru Tenant B');
    addUser('super', 'hq', 'super_admin', 'Joshua');
    addUser('super-di-a', A, 'super_admin', 'Super Nyasar');
  });

  describe('ListTenantUsersUseCase (tab Students / Mentors / Staff)', () => {
    const list = (input: Parameters<ListTenantUsersUseCase['execute']>[0]) => new ListTenantUsersUseCase(userRepo as any).execute(input);

    it('tanpa filter menampilkan semua grup tenant itu, diurutkan nama, tanpa super admin dan tanpa tenant lain', async () => {
      const result = await list({ tenantId: A });
      expect(result.items.map((u) => u.name)).toEqual(['Andi Siswa', 'Budi Admin', 'Citra Guru', 'Dewi Siswa']);
      expect(result.items.every((u) => u.role !== ('super_admin' as string))).toBe(true);
    });

    it('filter group memetakan tab ke role yang benar', async () => {
      expect((await list({ tenantId: A, group: 'students' })).items.map((u) => u.id)).toEqual(['siswa-1', 'siswa-2']);
      expect((await list({ tenantId: A, group: 'mentors' })).items.map((u) => u.id)).toEqual(['guru-a']);
      expect((await list({ tenantId: A, group: 'staff' })).items.map((u) => u.id)).toEqual(['admin-a']);
    });

    it('counts untuk badge tab selalu total tenant, walau daftar sedang difilter', async () => {
      const result = await list({ tenantId: A, group: 'mentors', search: 'zzz' });
      expect(result.items).toHaveLength(0);
      expect(result.counts).toEqual({ all: 4, students: 2, mentors: 1, staff: 1 });
    });

    it('filter status dan pencarian nama/email', async () => {
      expect((await list({ tenantId: A, status: 'inactive' })).items.map((u) => u.id)).toEqual(['siswa-2']);
      expect((await list({ tenantId: A, search: 'citra' })).items.map((u) => u.id)).toEqual(['guru-a']);
      expect((await list({ tenantId: A, search: 'admin-a@test' })).items.map((u) => u.id)).toEqual(['admin-a']);
    });

    it('tidak pernah membocorkan user tenant lain', async () => {
      const result = await list({ tenantId: B });
      expect(result.items.map((u) => u.id)).toEqual(['guru-b']);
      expect(result.counts.all).toBe(1);
    });

    it('item tidak memuat password hash', async () => {
      const result = await list({ tenantId: A });
      expect(JSON.stringify(result)).not.toContain('passwordHash');
    });

    it('pagination memotong hasil terurut', async () => {
      const page2 = await list({ tenantId: A, page: 2, limit: 3 });
      expect(page2.items.map((u) => u.name)).toEqual(['Dewi Siswa']);
      expect(page2.pagination).toEqual({ currentPage: 2, totalPages: 2, totalItems: 4, limit: 3 });
    });
  });

  describe('CreateTenantUserUseCase', () => {
    const build = () =>
      new CreateTenantUserUseCase(tenantRepo as any, userRepo as any, new EntitlementService(new FakeEntitlementRepository(store) as any, noCache as any));

    const withStaffQuota = (limit: number) => {
      seedFeature(store, { code: 'MAX_ADMIN_ROLES', name: 'Admin', type: 'quantity' });
      seedPlan(store, { id: 'plan', name: 'Plan', price: 1, billingCycle: 'monthly' });
      seedPlanFeature(store, { planId: 'plan', featureCode: 'MAX_ADMIN_ROLES', value: String(limit) });
      seedSubscription(store, { tenantId: A, planId: 'plan', status: 'active' });
    };

    it('membuat siswa, mentor, dan staff dengan role sesuai, status aktif, password ter-hash', async () => {
      withStaffQuota(10);
      const student = await build().execute({ tenantId: A, name: 'Siswa Baru', email: 'baru@test.id', password: 'Rahasia123', role: 'student' });
      const mentor = await build().execute({ tenantId: A, name: 'Mentor Baru', email: 'mentor@test.id', password: 'Rahasia123', role: 'teacher' });
      const staff = await build().execute({ tenantId: A, name: 'Staff Baru', email: 'staff@test.id', password: 'Rahasia123', role: 'tenant_admin' });

      expect([student.role, mentor.role, staff.role]).toEqual(['student', 'teacher', 'tenant_admin']);
      expect(student.status).toBe('active');
      const stored = store.usersByEmail.get('baru@test.id')!;
      expect(stored.tenantId).toBe(A);
      expect(stored.passwordHash).not.toBe('Rahasia123');
      expect(await bcrypt.compare('Rahasia123', stored.passwordHash)).toBe(true);
      expect(JSON.stringify(student)).not.toContain('passwordHash');
    });

    it('kuota akun internal hanya menghitung mentor dan staff: penuh -> 403 untuk keduanya, siswa tetap bisa', async () => {
      withStaffQuota(2);

      await expect(
        build().execute({ tenantId: A, name: 'Mentor Lagi', email: 'm2@test.id', password: 'Rahasia123', role: 'teacher' })
      ).rejects.toMatchObject({ statusCode: 403 });
      await expect(
        build().execute({ tenantId: A, name: 'Staff Lagi', email: 's2@test.id', password: 'Rahasia123', role: 'tenant_admin' })
      ).rejects.toMatchObject({ statusCode: 403 });

      const student = await build().execute({ tenantId: A, name: 'Siswa Lagi', email: 'sw@test.id', password: 'Rahasia123', role: 'student' });
      expect(student.role).toBe('student');
    });

    it('email yang sudah terdaftar (di tenant mana pun) -> 409', async () => {
      await expect(
        build().execute({ tenantId: A, name: 'Dobel', email: 'guru-b@test.id', password: 'Rahasia123', role: 'student' })
      ).rejects.toMatchObject({ statusCode: 409 });
    });

    it('tenant tidak ada -> 404', async () => {
      await expect(
        build().execute({ tenantId: 'gak-ada', name: 'Siswa', email: 'x@test.id', password: 'Rahasia123', role: 'student' })
      ).rejects.toMatchObject({ statusCode: 404 });
    });
  });

  describe('GetTenantUserUseCase (User Profile)', () => {
    const build = () => new GetTenantUserUseCase(userRepo as any, enrollmentRepo as any, classRepo as any, activityRepo as any);
    const logFor = (userId: string, action: string, at: number) =>
      activityRepo.create({
        tenantId: A, userId, actorName: 'x', actorEmail: 'x@test.id', role: 'student', action, method: 'POST', path: '/api/x',
        statusCode: 200, status: 'success', message: 'ok', ipAddress: '10.0.0.1', userAgent: 'secret-agent',
      }).then(() => {
        store.activityLogs[store.activityLogs.length - 1]!.createdAt = new Date(at);
      });

    beforeEach(() => {
      store.courses.set('c1', { id: 'c1', tenantId: A, strapiCourseId: 's1', name: 'Matematika', learningType: 'sequential', gradingStyle: null, createdAt: new Date() });
    });

    it('siswa: info + learning history (course, mentor, status, pelajaran selesai) tanpa workload', async () => {
      store.enrollments.set('e1', {
        id: 'e1', tenantId: A, studentId: 'siswa-1', courseId: 'c1', classId: null, mentorId: 'guru-a', status: 'active',
        startDate: new Date('2026-02-01'), endDate: null, createdAt: new Date('2026-02-01'),
      });
      store.completedLessons.set('e1', 7);

      const detail = await build().execute(A, 'siswa-1');
      expect(detail.user).toMatchObject({ id: 'siswa-1', name: 'Andi Siswa', role: 'student', status: 'active' });
      expect(detail.learningHistory).toEqual([
        expect.objectContaining({ enrollmentId: 'e1', courseName: 'Matematika', mentorName: 'Citra Guru', status: 'active', completedLessons: 7 }),
      ]);
      expect(detail.workload).toBeUndefined();
    });

    it('mentor: workload (enrollment aktif/selesai/total dan jumlah kelas) tanpa learning history', async () => {
      const base = { tenantId: A, courseId: 'c1', classId: null, mentorId: 'guru-a', startDate: null, endDate: null, createdAt: new Date() };
      store.enrollments.set('e1', { ...base, id: 'e1', studentId: 'siswa-1', status: 'active' });
      store.enrollments.set('e2', { ...base, id: 'e2', studentId: 'siswa-2', status: 'completed' });
      store.enrollments.set('e3', { ...base, id: 'e3', studentId: 'siswa-1', status: 'dropped' });
      const baseClass = { tenantId: A, courseId: 'c1', status: 'active' as const, scheduleNote: null, startDate: null, endDate: null, createdAt: new Date() };
      store.classes.set('k1', { ...baseClass, id: 'k1', name: 'Kelas 1' });
      store.classes.set('k2', { ...baseClass, id: 'k2', name: 'Kelas 2' });
      store.classMentors.set('k1', ['guru-a']);
      store.classMentors.set('k2', ['guru-lain']);

      const detail = await build().execute(A, 'guru-a');
      expect(detail.workload).toEqual({ activeEnrollments: 1, completedEnrollments: 1, totalEnrollments: 3, classes: 1 });
      expect(detail.learningHistory).toBeUndefined();
    });

    it('staff: hanya info dan riwayat aktivitas', async () => {
      const detail = await build().execute(A, 'admin-a');
      expect(detail.learningHistory).toBeUndefined();
      expect(detail.workload).toBeUndefined();
      expect(detail.recentActivity).toEqual([]);
    });

    it('riwayat aktivitas: hanya milik user itu, 10 terbaru, tanpa IP dan user agent', async () => {
      for (let i = 0; i < 12; i++) await logFor('siswa-1', `aksi-${i}`, 1_000 + i);
      await logFor('guru-a', 'aksi-orang-lain', 5_000);

      const detail = await build().execute(A, 'siswa-1');
      expect(detail.recentActivity).toHaveLength(10);
      expect(detail.recentActivity[0]!.action).toBe('aksi-11');
      expect(detail.recentActivity.some((a) => a.action === 'aksi-orang-lain')).toBe(false);
      expect(JSON.stringify(detail.recentActivity)).not.toContain('10.0.0.1');
      expect(JSON.stringify(detail.recentActivity)).not.toContain('secret-agent');
    });

    it('user tenant lain, super admin, atau id ngawur -> 404 (tidak membocorkan keberadaan)', async () => {
      await expect(build().execute(A, 'guru-b')).rejects.toMatchObject({ statusCode: 404 });
      await expect(build().execute(A, 'super-di-a')).rejects.toMatchObject({ statusCode: 404 });
      await expect(build().execute(A, 'gak-ada')).rejects.toMatchObject({ statusCode: 404 });
    });

    it('respons tidak memuat password hash', async () => {
      expect(JSON.stringify(await build().execute(A, 'siswa-1'))).not.toContain('passwordHash');
    });
  });

  describe('UpdateTenantUserUseCase', () => {
    const build = () => new UpdateTenantUserUseCase(userRepo as any, enrollmentRepo as any, revoker);
    const base = { tenantId: A, actorId: 'admin-a' };

    it('ubah nama tidak mencabut sesi', async () => {
      const result = await build().execute({ ...base, userId: 'siswa-1', name: 'Andi Baru' });
      expect(result.name).toBe('Andi Baru');
      expect(revoked).toEqual([]);
    });

    it('ubah email: unik (409 jika dipakai orang lain), dan sesi dicabut', async () => {
      await expect(build().execute({ ...base, userId: 'siswa-1', email: 'guru-b@test.id' })).rejects.toMatchObject({ statusCode: 409 });
      expect(revoked).toEqual([]);

      const result = await build().execute({ ...base, userId: 'siswa-1', email: 'andi.baru@test.id' });
      expect(result.email).toBe('andi.baru@test.id');
      expect(revoked).toEqual(['siswa-1']);
    });

    it('mengirim email yang sama dengan miliknya sendiri tidak dianggap duplikat dan tidak mencabut sesi', async () => {
      await build().execute({ ...base, userId: 'siswa-1', email: 'SISWA-1@test.id' });
      expect(revoked).toEqual([]);
    });

    it('role mentor <-> staff bisa diubah, sesi dicabut agar token lama tidak bawa role lama', async () => {
      const promoted = await build().execute({ ...base, userId: 'guru-a', role: 'tenant_admin' });
      expect(promoted.role).toBe('tenant_admin');
      expect(revoked).toEqual(['guru-a']);

      const demoted = await build().execute({ ...base, userId: 'guru-a', role: 'teacher' });
      expect(demoted.role).toBe('teacher');
    });

    it('tidak bisa mengubah role akun sendiri -> 403', async () => {
      await expect(build().execute({ ...base, userId: 'admin-a', role: 'teacher' })).rejects.toMatchObject({ statusCode: 403 });
      expect(store.usersByEmail.get('admin-a@test.id')!.role).toBe('tenant_admin');
    });

    it('role siswa tidak bisa diubah, dan orang lain tidak bisa dijadikan siswa -> 400', async () => {
      await expect(build().execute({ ...base, userId: 'siswa-1', role: 'teacher' })).rejects.toMatchObject({ statusCode: 400 });
      await expect(build().execute({ ...base, userId: 'guru-a', role: 'student' })).rejects.toMatchObject({ statusCode: 400 });
    });

    it('mentor yang masih membimbing enrollment aktif tidak bisa diubah rolenya -> 409', async () => {
      store.enrollments.set('e1', {
        id: 'e1', tenantId: A, studentId: 'siswa-1', courseId: null, classId: null, mentorId: 'guru-a', status: 'active',
        startDate: null, endDate: null, createdAt: new Date(),
      });
      await expect(build().execute({ ...base, userId: 'guru-a', role: 'tenant_admin' })).rejects.toMatchObject({ statusCode: 409 });
      expect(store.usersByEmail.get('guru-a@test.id')!.role).toBe('teacher');
    });

    it('user tenant lain / super admin -> 404 dan tidak ada yang berubah', async () => {
      await expect(build().execute({ ...base, userId: 'guru-b', name: 'Diretas' })).rejects.toMatchObject({ statusCode: 404 });
      await expect(build().execute({ ...base, userId: 'super-di-a', name: 'Diretas' })).rejects.toMatchObject({ statusCode: 404 });
      expect(store.usersByEmail.get('guru-b@test.id')!.name).toBe('Guru Tenant B');
    });
  });

  describe('ResetTenantUserPasswordUseCase', () => {
    const build = () => new ResetTenantUserPasswordUseCase(userRepo as any, revoker);

    it('mengganti hash dan mengeluarkan semua sesi user tersebut', async () => {
      await build().execute({ tenantId: A, userId: 'siswa-1', actorId: 'admin-a', newPassword: 'Baru12345' });

      const stored = store.usersByEmail.get('siswa-1@test.id')!;
      expect(await bcrypt.compare('Baru12345', stored.passwordHash)).toBe(true);
      expect(revoked).toEqual(['siswa-1']);
    });

    it('akun sendiri harus lewat menu profil -> 400, tidak ada yang berubah', async () => {
      await expect(build().execute({ tenantId: A, userId: 'admin-a', actorId: 'admin-a', newPassword: 'Baru12345' })).rejects.toMatchObject({ statusCode: 400 });
      expect(store.usersByEmail.get('admin-a@test.id')!.passwordHash).toBe('x');
      expect(revoked).toEqual([]);
    });

    it('user tenant lain -> 404 dan password tidak berubah', async () => {
      await expect(build().execute({ tenantId: A, userId: 'guru-b', actorId: 'admin-a', newPassword: 'Baru12345' })).rejects.toMatchObject({ statusCode: 404 });
      expect(store.usersByEmail.get('guru-b@test.id')!.passwordHash).toBe('x');
      expect(revoked).toEqual([]);
    });
  });

  describe('UpdateTenantUserStatusUseCase (nonaktifkan akun)', () => {
    const build = () => new UpdateTenantUserStatusUseCase(userRepo as any, revoker);

    it('menonaktifkan akun, mencabut sesi, lalu bisa diaktifkan kembali tanpa pencabutan sesi', async () => {
      const off = await build().execute({ tenantId: A, userId: 'siswa-1', actorId: 'admin-a', status: 'inactive' });
      expect(off.status).toBe('inactive');
      expect(revoked).toEqual(['siswa-1']);

      const on = await build().execute({ tenantId: A, userId: 'siswa-1', actorId: 'admin-a', status: 'active' });
      expect(on.status).toBe('active');
      expect(revoked).toEqual(['siswa-1']);
    });

    it('mengirim status yang sama tidak mencabut sesi lagi', async () => {
      await build().execute({ tenantId: A, userId: 'siswa-2', actorId: 'admin-a', status: 'inactive' });
      expect(revoked).toEqual([]);
    });

    it('tidak bisa menonaktifkan akun sendiri -> 403', async () => {
      await expect(build().execute({ tenantId: A, userId: 'admin-a', actorId: 'admin-a', status: 'inactive' })).rejects.toMatchObject({ statusCode: 403 });
      expect(store.usersByEmail.get('admin-a@test.id')!.status).toBe('active');
    });

    it('user tenant lain -> 404 dan status tidak berubah', async () => {
      await expect(build().execute({ tenantId: A, userId: 'guru-b', actorId: 'admin-a', status: 'inactive' })).rejects.toMatchObject({ statusCode: 404 });
      expect(store.usersByEmail.get('guru-b@test.id')!.status).toBe('active');
    });

    it('akun nonaktif ditolak saat login (403) walau password benar, dan bisa login lagi setelah diaktifkan', async () => {
      const hash = await bcrypt.hash('Rahasia123', 4);
      store.usersByEmail.set('siswa-1@test.id', { ...store.usersByEmail.get('siswa-1@test.id')!, passwordHash: hash });
      const auth = new AuthenticateUserUseCase(userRepo as any, tenantRepo as any);

      await build().execute({ tenantId: A, userId: 'siswa-1', actorId: 'admin-a', status: 'inactive' });
      await expect(auth.execute({ email: 'siswa-1@test.id', password: 'Rahasia123' })).rejects.toMatchObject({ statusCode: 403 });
      await expect(auth.execute({ email: 'siswa-1@test.id', password: 'salah' })).rejects.toMatchObject({ statusCode: 401 });

      await build().execute({ tenantId: A, userId: 'siswa-1', actorId: 'admin-a', status: 'active' });
      const result = await auth.execute({ email: 'siswa-1@test.id', password: 'Rahasia123' });
      expect(result.user.id).toBe('siswa-1');
    });
  });

  describe('Validasi input (DTO)', () => {
    const valid = { name: 'Siswa Baru', email: 'baru@test.id', password: 'Rahasia123', role: 'student' };

    it('create user: email dinormalisasi, role hanya student/teacher/curriculum/tenant_admin', () => {
      expect(createTenantUserSchema.parse({ ...valid, email: '  Baru@Test.ID ' }).email).toBe('baru@test.id');
      expect(createTenantUserSchema.safeParse({ ...valid, role: 'super_admin' }).success).toBe(false);
      expect(createTenantUserSchema.safeParse({ ...valid, role: 'curriculum' }).success).toBe(true);
      expect(createTenantUserSchema.safeParse({ ...valid, role: 'kepala-sekolah' }).success).toBe(false);
    });

    it.each([['pendek', 'Ab1'], ['tanpa angka', 'HurufSaja'], ['tanpa huruf', '1234567890']])('password %s ditolak', (_label, password) => {
      expect(createTenantUserSchema.safeParse({ ...valid, password }).success).toBe(false);
      expect(resetTenantUserPasswordSchema.safeParse({ newPassword: password }).success).toBe(false);
    });

    it('update user wajib minimal satu field', () => {
      expect(updateTenantUserSchema.safeParse({}).success).toBe(false);
      expect(updateTenantUserSchema.safeParse({ role: 'teacher' }).success).toBe(true);
    });

    it('status hanya active atau inactive; query group hanya students/mentors/staff', () => {
      expect(updateTenantUserStatusSchema.safeParse({ status: 'banned' }).success).toBe(false);
      expect(listTenantUsersQuerySchema.safeParse({ group: 'admins' }).success).toBe(false);
      expect(listTenantUsersQuerySchema.parse({ group: 'mentors', page: '2', limit: '10' })).toEqual({ group: 'mentors', page: 2, limit: 10 });
    });
  });

  describe('likePattern', () => {
    it('karakter wildcard dari input user di-escape supaya dicari sebagai teks biasa', () => {
      expect(likePattern('budi')).toBe('%budi%');
      expect(likePattern('100%')).toBe('%100\\%%');
      expect(likePattern('a_b')).toBe('%a\\_b%');
      expect(likePattern('c:\\x')).toBe('%c:\\\\x%');
    });
  });
});
