import { describe, it, expect, beforeEach } from 'vitest';
import { CreateIndividualEnrollmentUseCase } from '@/application/use-cases/CreateIndividualEnrollmentUseCase';
import { ListIndividualEnrollmentsUseCase } from '@/application/use-cases/ListIndividualEnrollmentsUseCase';
import { ListTenantCoursesUseCase } from '@/application/use-cases/ListTenantCoursesUseCase';
import { EntitlementService } from '@/application/services/EntitlementService';
import { createIndividualEnrollmentSchema, listEnrollmentsQuerySchema } from '@/presentation/dtos/EnrollmentDTO';
import {
  createFakeStore,
  FakeCourseRepository,
  FakeEnrollmentRepository,
  FakeEntitlementRepository,
  FakeUserRepository,
  seedFeature,
  seedPlan,
  seedPlanFeature,
  seedSubscription,
  type FakeStore,
  type FakeUserRecord,
} from '../helpers/fakeRepositories';
import type { Enrollment } from '@/domain/enrollments';

const A = 'tenant-a';
const B = 'tenant-b';
const NOW = new Date('2026-10-03T08:00:00Z');

describe('Enrollment individual (Tenant Admin)', () => {
  let store: FakeStore;
  let userRepo: FakeUserRepository;
  let courseRepo: FakeCourseRepository;
  let enrollmentRepo: FakeEnrollmentRepository;

  const noCache = { lookup: async () => ({ hit: null, slot: null }), store: async () => undefined, invalidateTenant: async () => undefined };

  const addUser = (id: string, tenantId: string, role: FakeUserRecord['role'], name: string, status: FakeUserRecord['status'] = 'active') => {
    const record: FakeUserRecord = { id, tenantId, name, email: `${id}@test.id`, passwordHash: 'x', role, status, createdAt: new Date() };
    store.usersByEmail.set(record.email, record);
  };
  const addCourse = (id: string, tenantId: string, name: string) =>
    store.courses.set(id, { id, tenantId, strapiCourseId: `s-${id}`, name, learningType: 'sequential', gradingStyle: null, createdAt: new Date() });
  const addEnrollment = (id: string, over: Partial<Enrollment>) =>
    store.enrollments.set(id, {
      id, tenantId: A, studentId: 'siswa-1', courseId: 'mtk', classId: null, mentorId: 'guru-1', status: 'active',
      startDate: null, endDate: null, createdAt: new Date('2026-09-01'), ...over,
    });

  const buildCreate = () =>
    new CreateIndividualEnrollmentUseCase(
      userRepo as any,
      courseRepo as any,
      enrollmentRepo as any,
      new EntitlementService(new FakeEntitlementRepository(store) as any, noCache as any),
      () => NOW
    );

  const withStudentQuota = (limit: number) => {
    seedFeature(store, { code: 'MAX_ACTIVE_STUDENTS', name: 'Siswa', type: 'quantity' });
    seedPlan(store, { id: 'plan', name: 'Plan', price: 1, billingCycle: 'monthly' });
    seedPlanFeature(store, { planId: 'plan', featureCode: 'MAX_ACTIVE_STUDENTS', value: String(limit) });
    seedSubscription(store, { tenantId: A, planId: 'plan', status: 'active' });
  };

  const input = { tenantId: A, studentId: 'siswa-1', courseId: 'mtk', mentorId: 'guru-1' };

  beforeEach(() => {
    store = createFakeStore();
    userRepo = new FakeUserRepository(store);
    courseRepo = new FakeCourseRepository(store);
    enrollmentRepo = new FakeEnrollmentRepository(store);

    addUser('siswa-1', A, 'student', 'Andi Siswa');
    addUser('siswa-2', A, 'student', 'Dewi Siswa');
    addUser('guru-1', A, 'teacher', 'Citra Guru');
    addUser('admin-1', A, 'tenant_admin', 'Budi Admin');
    addUser('siswa-b', B, 'student', 'Siswa B');
    addUser('guru-b', B, 'teacher', 'Guru B');
    addCourse('mtk', A, 'Matematika');
    addCourse('ipa', A, 'IPA');
    addCourse('course-b', B, 'Course Tenant B');
    withStudentQuota(100);
  });

  describe('CreateIndividualEnrollmentUseCase (New Enrollment)', () => {
    it('membuat enrollment privat: tanpa kelas, status aktif, tanggal mulai default = sekarang', async () => {
      const created = await buildCreate().execute(input);

      expect(created).toMatchObject({
        tenantId: A, studentId: 'siswa-1', courseId: 'mtk', mentorId: 'guru-1', classId: null, status: 'active', startDate: NOW, endDate: null,
      });
      expect(store.enrollments.size).toBe(1);
    });

    it('tanggal mulai dan selesai dari admin dipakai apa adanya', async () => {
      const startDate = new Date('2026-11-01T00:00:00Z');
      const endDate = new Date('2027-02-01T00:00:00Z');
      const created = await buildCreate().execute({ ...input, startDate, endDate });
      expect(created).toMatchObject({ startDate, endDate });
    });

    it('endDate yang tidak setelah startDate -> 400', async () => {
      const same = new Date('2026-11-01T00:00:00Z');
      await expect(buildCreate().execute({ ...input, startDate: same, endDate: same })).rejects.toMatchObject({ statusCode: 400 });
      await expect(buildCreate().execute({ ...input, endDate: new Date('2026-01-01T00:00:00Z') })).rejects.toMatchObject({ statusCode: 400 });
      expect(store.enrollments.size).toBe(0);
    });

    describe('validasi murid', () => {
      it.each([
        ['murid dari tenant lain', 'siswa-b'],
        ['akun yang bukan murid (mentor)', 'guru-1'],
        ['akun staff', 'admin-1'],
        ['id yang tidak ada', 'gak-ada'],
      ])('%s -> 404', async (_label, studentId) => {
        await expect(buildCreate().execute({ ...input, studentId })).rejects.toMatchObject({ statusCode: 404 });
        expect(store.enrollments.size).toBe(0);
      });

      it('murid nonaktif -> 409', async () => {
        addUser('siswa-off', A, 'student', 'Siswa Off', 'inactive');
        await expect(buildCreate().execute({ ...input, studentId: 'siswa-off' })).rejects.toMatchObject({ statusCode: 409 });
      });
    });

    describe('validasi course', () => {
      it('course tenant lain atau tidak ada -> 404', async () => {
        await expect(buildCreate().execute({ ...input, courseId: 'course-b' })).rejects.toMatchObject({ statusCode: 404 });
        await expect(buildCreate().execute({ ...input, courseId: 'gak-ada' })).rejects.toMatchObject({ statusCode: 404 });
        expect(store.enrollments.size).toBe(0);
      });
    });

    describe('validasi mentor', () => {
      it.each([
        ['mentor tenant lain', 'guru-b'],
        ['akun yang bukan mentor (staff)', 'admin-1'],
        ['murid dipakai sebagai mentor', 'siswa-2'],
        ['id yang tidak ada', 'gak-ada'],
      ])('%s -> 404', async (_label, mentorId) => {
        await expect(buildCreate().execute({ ...input, mentorId })).rejects.toMatchObject({ statusCode: 404 });
        expect(store.enrollments.size).toBe(0);
      });

      it('mentor nonaktif -> 409', async () => {
        addUser('guru-off', A, 'teacher', 'Guru Off', 'inactive');
        await expect(buildCreate().execute({ ...input, mentorId: 'guru-off' })).rejects.toMatchObject({ statusCode: 409 });
      });
    });

    describe('duplikat', () => {
      it('murid yang sama di course yang sama saat masih aktif -> 409', async () => {
        await buildCreate().execute(input);
        await expect(buildCreate().execute({ ...input, mentorId: 'guru-1' })).rejects.toMatchObject({ statusCode: 409 });
        expect(store.enrollments.size).toBe(1);
      });

      it('boleh daftar lagi jika enrollment sebelumnya sudah completed atau dropped', async () => {
        addEnrollment('lama-1', { status: 'completed' });
        addEnrollment('lama-2', { status: 'dropped' });
        await expect(buildCreate().execute(input)).resolves.toMatchObject({ status: 'active' });
      });

      it('murid yang sama di course lain, atau murid lain di course yang sama, tidak dianggap duplikat', async () => {
        await buildCreate().execute(input);
        await expect(buildCreate().execute({ ...input, courseId: 'ipa' })).resolves.toBeDefined();
        await expect(buildCreate().execute({ ...input, studentId: 'siswa-2' })).resolves.toBeDefined();
      });
    });

    describe('kuota MAX_ACTIVE_STUDENTS', () => {
      it('penuh -> 403 dan tidak ada enrollment yang tersimpan', async () => {
        store = createFakeStore();
        userRepo = new FakeUserRepository(store);
        courseRepo = new FakeCourseRepository(store);
        enrollmentRepo = new FakeEnrollmentRepository(store);
        addUser('siswa-1', A, 'student', 'Andi');
        addUser('siswa-2', A, 'student', 'Dewi');
        addUser('guru-1', A, 'teacher', 'Citra');
        addCourse('mtk', A, 'Matematika');
        withStudentQuota(1);

        await buildCreate().execute(input);
        await expect(buildCreate().execute({ ...input, studentId: 'siswa-2' })).rejects.toMatchObject({ statusCode: 403 });
        expect(store.enrollments.size).toBe(1);
      });

      it('enrollment yang sudah completed/dropped tidak memakan kuota', async () => {
        store = createFakeStore();
        userRepo = new FakeUserRepository(store);
        courseRepo = new FakeCourseRepository(store);
        enrollmentRepo = new FakeEnrollmentRepository(store);
        addUser('siswa-1', A, 'student', 'Andi');
        addUser('guru-1', A, 'teacher', 'Citra');
        addCourse('mtk', A, 'Matematika');
        withStudentQuota(1);
        addEnrollment('lama', { status: 'completed' });

        await expect(buildCreate().execute(input)).resolves.toBeDefined();
      });
    });
  });

  describe('ListIndividualEnrollmentsUseCase (Master Enrollment Data)', () => {
    const list = (over: Partial<Parameters<ListIndividualEnrollmentsUseCase['execute']>[0]> = {}) =>
      new ListIndividualEnrollmentsUseCase(enrollmentRepo as any).execute({ tenantId: A, ...over });

    beforeEach(() => {
      addEnrollment('e1', { studentId: 'siswa-1', courseId: 'mtk', mentorId: 'guru-1', status: 'active', createdAt: new Date('2026-09-01') });
      addEnrollment('e2', { studentId: 'siswa-2', courseId: 'ipa', mentorId: 'guru-1', status: 'completed', createdAt: new Date('2026-09-10') });
      addEnrollment('e3', { studentId: 'siswa-2', courseId: 'mtk', mentorId: null, status: 'dropped', createdAt: new Date('2026-09-20') });
      addEnrollment('kelas', { studentId: 'siswa-1', classId: 'class-1', createdAt: new Date('2026-09-25') });
      addEnrollment('tenant-b', { tenantId: B, studentId: 'siswa-b', courseId: 'course-b', mentorId: 'guru-b', createdAt: new Date('2026-09-30') });
    });

    it('hanya enrollment privat milik tenant itu (kelas kelompok dan tenant lain tidak ikut), terbaru dulu', async () => {
      const result = await list();
      expect(result.items.map((e) => e.id)).toEqual(['e3', 'e2', 'e1']);
    });

    it('baris membawa nama murid, email, nama course, dan nama mentor', async () => {
      const first = (await list()).items.find((e) => e.id === 'e1')!;
      expect(first).toMatchObject({
        studentName: 'Andi Siswa', studentEmail: 'siswa-1@test.id', courseName: 'Matematika', mentorName: 'Citra Guru', status: 'active',
      });
      expect((await list()).items.find((e) => e.id === 'e3')!.mentorName).toBeNull();
    });

    it('filter status, course, mentor, dan pencarian nama murid', async () => {
      expect((await list({ status: 'completed' })).items.map((e) => e.id)).toEqual(['e2']);
      expect((await list({ courseId: 'mtk' })).items.map((e) => e.id)).toEqual(['e3', 'e1']);
      expect((await list({ mentorId: 'guru-1' })).items.map((e) => e.id)).toEqual(['e2', 'e1']);
      expect((await list({ search: 'dewi' })).items.map((e) => e.id)).toEqual(['e3', 'e2']);
    });

    it('pagination memotong hasil terurut', async () => {
      const page2 = await list({ page: 2, limit: 2 });
      expect(page2.items.map((e) => e.id)).toEqual(['e1']);
      expect(page2.pagination).toEqual({ currentPage: 2, totalPages: 2, totalItems: 3, limit: 2 });
    });

    it('tenant tanpa enrollment mendapat daftar kosong, bukan error', async () => {
      const result = await new ListIndividualEnrollmentsUseCase(enrollmentRepo as any).execute({ tenantId: 'kosong' });
      expect(result.items).toEqual([]);
      expect(result.pagination.totalPages).toBe(1);
    });
  });

  describe('ListTenantCoursesUseCase (dropdown / Course Directory)', () => {
    const list = (over: Partial<Parameters<ListTenantCoursesUseCase['execute']>[0]> = {}) =>
      new ListTenantCoursesUseCase(courseRepo as any).execute({ tenantId: A, ...over });

    it('hanya course milik tenant itu, urut nama', async () => {
      expect((await list()).items.map((c) => c.name)).toEqual(['IPA', 'Matematika']);
      expect((await list({ tenantId: B })).items.map((c) => c.name)).toEqual(['Course Tenant B']);
    });

    it('pencarian nama dan pagination', async () => {
      expect((await list({ search: 'mat' })).items.map((c) => c.id)).toEqual(['mtk']);
      const page2 = await list({ page: 2, limit: 1 });
      expect(page2.items.map((c) => c.id)).toEqual(['mtk']);
      expect(page2.pagination.totalItems).toBe(2);
    });
  });

  describe('Validasi input (DTO)', () => {
    const ids = {
      studentId: '8d6e2f3a-1b4c-4d5e-9f60-718293a4b5c6',
      courseId: '9d6e2f3a-1b4c-4d5e-9f60-718293a4b5c6',
      mentorId: 'ad6e2f3a-1b4c-4d5e-9f60-718293a4b5c6',
    };

    it('murid, course, dan mentor wajib; tanggal opsional dan dikonversi ke Date', () => {
      const parsed = createIndividualEnrollmentSchema.parse({ ...ids, startDate: '2026-11-01', endDate: null });
      expect(parsed.startDate).toBeInstanceOf(Date);
      expect(parsed.endDate).toBeNull();

      expect(createIndividualEnrollmentSchema.safeParse({ ...ids, mentorId: undefined }).success).toBe(false);
      expect(createIndividualEnrollmentSchema.safeParse({ ...ids, studentId: 'bukan-uuid' }).success).toBe(false);
      expect(createIndividualEnrollmentSchema.safeParse({ ...ids, startDate: 'kemarin sore' }).success).toBe(false);
    });

    it('tenantId dari body dibuang, tenant selalu diambil dari URL', () => {
      const parsed = createIndividualEnrollmentSchema.parse({ ...ids, tenantId: 'ad6e2f3a-1b4c-4d5e-9f60-000000000000' });
      expect('tenantId' in parsed).toBe(false);
    });

    it('query list: status hanya active/completed/dropped', () => {
      expect(listEnrollmentsQuerySchema.safeParse({ status: 'pending' }).success).toBe(false);
      expect(listEnrollmentsQuerySchema.parse({ status: 'active', page: '2' })).toEqual({ status: 'active', page: 2 });
    });
  });
});
