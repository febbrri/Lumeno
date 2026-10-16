import { describe, it, expect, beforeEach } from 'vitest';
import { GetCourseOverviewUseCase } from '@/application/use-cases/GetCourseOverviewUseCase';
import { ListCourseEnrollmentsUseCase } from '@/application/use-cases/ListCourseEnrollmentsUseCase';
import { ListCourseCatalogUseCase } from '@/application/use-cases/ListCourseCatalogUseCase';
import { RegisterCourseUseCase } from '@/application/use-cases/RegisterCourseUseCase';
import { ListTenantCoursesUseCase } from '@/application/use-cases/ListTenantCoursesUseCase';
import { GetTenantDashboardUseCase } from '@/application/use-cases/GetTenantDashboardUseCase';
import { EntitlementService } from '@/application/services/EntitlementService';
import { registerCourseSchema, listCourseEnrollmentsQuerySchema } from '@/presentation/dtos/CourseDTO';
import {
  createFakeStore,
  FakeClassRepository,
  FakeContentProvider,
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

describe('Course Directory, Overview, dan Dashboard (Tenant Admin)', () => {
  let store: FakeStore;
  let courseRepo: FakeCourseRepository;
  let enrollmentRepo: FakeEnrollmentRepository;
  let classRepo: FakeClassRepository;
  let userRepo: FakeUserRepository;
  let content: FakeContentProvider;

  const noCache = { lookup: async () => ({ hit: null, slot: null }), store: async () => undefined, invalidateTenant: async () => undefined };
  const entitlement = () => new EntitlementService(new FakeEntitlementRepository(store) as any, noCache as any);
  const addUser = (id: string, tenantId: string, role: FakeUserRecord['role'], name: string, status: FakeUserRecord['status'] = 'active') => {
    store.usersByEmail.set(`${id}@test.id`, { id, tenantId, name, email: `${id}@test.id`, passwordHash: 'x', role, status, createdAt: new Date() });
  };
  const addEnrollment = (id: string, over: Partial<Enrollment> = {}) =>
    store.enrollments.set(id, {
      id, tenantId: A, studentId: 'siswa-1', courseId: 'mtk', classId: null, mentorId: 'guru-1', status: 'active',
      startDate: null, endDate: null, createdAt: new Date('2026-09-01'), ...over,
    });
  const withQuota = (code: string, limit: number) => {
    seedFeature(store, { code, name: code, type: 'quantity' });
    seedPlan(store, { id: 'plan', name: 'Plan', price: 1, billingCycle: 'monthly' });
    seedPlanFeature(store, { planId: 'plan', featureCode: code, value: String(limit) });
    seedSubscription(store, { tenantId: A, planId: 'plan', status: 'active' });
  };

  beforeEach(() => {
    store = createFakeStore();
    courseRepo = new FakeCourseRepository(store);
    enrollmentRepo = new FakeEnrollmentRepository(store);
    classRepo = new FakeClassRepository(store);
    userRepo = new FakeUserRepository(store);
    content = new FakeContentProvider();

    addUser('siswa-1', A, 'student', 'Andi Siswa');
    addUser('siswa-2', A, 'student', 'Dewi Siswa');
    addUser('siswa-3', A, 'student', 'Eka Siswa');
    addUser('guru-1', A, 'teacher', 'Citra Guru');
    addUser('guru-off', A, 'teacher', 'Guru Off', 'inactive');
    addUser('siswa-b', B, 'student', 'Siswa B');
    store.courses.set('mtk', { id: 'mtk', tenantId: A, strapiCourseId: 's-mtk', name: 'Matematika', learningType: 'sequential', gradingStyle: null, createdAt: new Date() });
    store.courses.set('ipa', { id: 'ipa', tenantId: A, strapiCourseId: 's-ipa', name: 'IPA', learningType: 'free_roam', gradingStyle: null, createdAt: new Date() });
    store.courses.set('course-b', { id: 'course-b', tenantId: B, strapiCourseId: 's-b', name: 'Course B', learningType: 'sequential', gradingStyle: null, createdAt: new Date() });
    content.add({ id: 's-mtk', name: 'Matematika', tenantId: A, description: 'Dasar aljabar', modules: 2, lessons: 3 });
    content.add({ id: 's-ipa', name: 'IPA', tenantId: A, modules: 1, lessons: 4 });
    content.add({ id: 's-baru', name: 'Fisika', tenantId: A, modules: 1, lessons: 2 });
    content.add({ id: 's-b', name: 'Course B', tenantId: B, modules: 1, lessons: 9 });
  });

  describe('ListTenantCoursesUseCase (Course Directory)', () => {
    it('menampilkan jumlah enrollment aktif dan jumlah kelas per course', async () => {
      addEnrollment('e1');
      addEnrollment('e2', { studentId: 'siswa-2' });
      addEnrollment('e3', { studentId: 'siswa-3', status: 'dropped' });
      store.classes.set('k1', { id: 'k1', tenantId: A, courseId: 'mtk', name: 'Batch 1', status: 'active', scheduleNote: null, startDate: null, endDate: null, createdAt: new Date() });

      const result = await new ListTenantCoursesUseCase(courseRepo as any).execute({ tenantId: A });
      expect(result.items.map((c) => [c.name, c.activeEnrollments, c.classCount])).toEqual([['IPA', 0, 0], ['Matematika', 2, 1]]);
    });
  });

  describe('GetCourseOverviewUseCase (Course Overview)', () => {
    const overview = (courseId: string, tenantId = A) =>
      new GetCourseOverviewUseCase(courseRepo as any, enrollmentRepo as any, classRepo as any, content).execute(tenantId, courseId);

    it('preview silabus (bab dan lesson berurutan), deskripsi, dan statistik pendaftaran', async () => {
      addEnrollment('e1');
      addEnrollment('e2', { studentId: 'siswa-2', status: 'completed' });
      store.classes.set('k1', { id: 'k1', tenantId: A, courseId: 'mtk', name: 'Batch 1', status: 'active', scheduleNote: null, startDate: null, endDate: null, createdAt: new Date() });

      const result = await overview('mtk');

      expect(result.syllabusStatus).toBe('available');
      expect(result.description).toBe('Dasar aljabar');
      expect(result.syllabus!.totalLessons).toBe(6);
      expect(result.syllabus!.modules.map((m) => [m.title, m.lessons.length])).toEqual([['Bab 1', 3], ['Bab 2', 3]]);
      expect(result.syllabus!.modules[0]!.lessons.map((l) => l.title)).toEqual(['Lesson 1.1', 'Lesson 1.2', 'Lesson 1.3']);
      expect(result.stats).toEqual({ enrollments: { active: 1, completed: 1, dropped: 0 }, classes: 1 });
    });

    it('Strapi mati: halaman tetap tampil dengan status unavailable, tanpa error', async () => {
      content.unavailable = true;
      const result = await overview('mtk');
      expect(result).toMatchObject({ syllabusStatus: 'unavailable', syllabus: null, description: null });
      expect(result.course.name).toBe('Matematika');
    });

    it('course sudah dihapus/belum terbit di Strapi -> not_found', async () => {
      content.courses.delete('s-mtk');
      expect((await overview('mtk')).syllabusStatus).toBe('not_found');
    });

    it('silabus milik tenant lain tidak pernah ditampilkan -> tenant_mismatch, isi tidak bocor', async () => {
      store.courses.set('curang', { id: 'curang', tenantId: A, strapiCourseId: 's-b', name: 'Curang', learningType: 'sequential', gradingStyle: null, createdAt: new Date() });
      const result = await overview('curang');

      expect(result.syllabusStatus).toBe('tenant_mismatch');
      expect(result.syllabus).toBeNull();
      expect(result.description).toBeNull();
      expect(JSON.stringify(result)).not.toContain('Lesson 1.1');
    });

    it('course tenant lain atau tidak ada -> 404', async () => {
      await expect(overview('course-b')).rejects.toMatchObject({ statusCode: 404 });
      await expect(overview('gak-ada')).rejects.toMatchObject({ statusCode: 404 });
    });
  });

  describe('ListCourseEnrollmentsUseCase (daftar enrollment di Course Overview)', () => {
    const list = (over: Partial<Parameters<ListCourseEnrollmentsUseCase['execute']>[0]> = {}) =>
      new ListCourseEnrollmentsUseCase(courseRepo as any, enrollmentRepo as any, content).execute({ tenantId: A, courseId: 'mtk', ...over });

    beforeEach(() => {
      store.classes.set('k1', { id: 'k1', tenantId: A, courseId: 'mtk', name: 'Batch 1', status: 'active', scheduleNote: null, startDate: null, endDate: null, createdAt: new Date() });
      addEnrollment('e1', { studentId: 'siswa-1', createdAt: new Date('2026-09-01') });
      addEnrollment('e2', { studentId: 'siswa-2', classId: 'k1', mentorId: null, createdAt: new Date('2026-09-05') });
      addEnrollment('e3', { studentId: 'siswa-3', status: 'dropped', createdAt: new Date('2026-09-10') });
      addEnrollment('e-ipa', { courseId: 'ipa', createdAt: new Date('2026-09-11') });
      store.completedLessons.set('e1', 3);
    });

    it('default menampilkan enrollment aktif saja (individual dan kelas), terbaru dulu, dengan progres % (3 dari 6)', async () => {
      const result = await list();
      expect(result.items.map((r) => r.enrollmentId)).toEqual(['e2', 'e1']);
      expect(result.items.find((r) => r.enrollmentId === 'e1')).toMatchObject({
        studentName: 'Andi Siswa', mentorName: 'Citra Guru', className: null, progress: { completedLessons: 3, totalLessons: 6, percent: 50 },
      });
      expect(result.items.find((r) => r.enrollmentId === 'e2')).toMatchObject({ className: 'Batch 1', mentorName: null });
    });

    it('status eksplisit, pencarian, dan pagination', async () => {
      expect((await list({ status: 'dropped' })).items.map((r) => r.enrollmentId)).toEqual(['e3']);
      expect((await list({ search: 'dewi' })).items.map((r) => r.enrollmentId)).toEqual(['e2']);
      const page2 = await list({ page: 2, limit: 1 });
      expect(page2.items.map((r) => r.enrollmentId)).toEqual(['e1']);
      expect(page2.pagination).toEqual({ currentPage: 2, totalPages: 2, totalItems: 2, limit: 1 });
    });

    it('Strapi mati: tetap tampil tanpa persentase', async () => {
      content.unavailable = true;
      const result = await list();
      expect(result.progressAvailable).toBe(false);
      expect(result.items.every((r) => r.progress.percent === null)).toBe(true);
    });

    it('course tenant lain -> 404', async () => {
      await expect(list({ courseId: 'course-b' })).rejects.toMatchObject({ statusCode: 404 });
    });
  });

  describe('ListCourseCatalogUseCase + RegisterCourseUseCase (tambah materi dari Strapi)', () => {
    const catalog = (input: Partial<Parameters<ListCourseCatalogUseCase['execute']>[0]> = {}) =>
      new ListCourseCatalogUseCase(courseRepo as any, content).execute({ tenantId: A, ...input });
    const register = (strapiCourseId: string, tenantId = A) =>
      new RegisterCourseUseCase(courseRepo as any, entitlement(), content).execute({ tenantId, strapiCourseId });

    it('katalog hanya berisi course milik tenant dan menandai yang sudah terdaftar', async () => {
      const result = await catalog();
      const byId = Object.fromEntries(result.items.map((c) => [c.id, c.registered]));
      expect(byId).toEqual({ 's-mtk': true, 's-ipa': true, 's-baru': false });
      expect(result.items.some((c) => c.id === 's-b')).toBe(false);
    });

    it('katalog saat Strapi mati -> 503', async () => {
      content.unavailable = true;
      await expect(catalog()).rejects.toMatchObject({ statusCode: 503 });
    });

    it('mendaftarkan course: nama diambil dari Strapi (bukan dari input), tenant dari URL', async () => {
      withQuota('MAX_COURSES', 10);
      const created = await register('s-baru');
      expect(created).toMatchObject({ tenantId: A, strapiCourseId: 's-baru', name: 'Fisika', learningType: 'sequential' });
      expect((await catalog()).items.find((c) => c.id === 's-baru')!.registered).toBe(true);
    });

    it('course milik tenant lain di Strapi tidak bisa didaftarkan (404 sama seperti tidak ada)', async () => {
      withQuota('MAX_COURSES', 10);
      const before = store.courses.size;
      await expect(register('s-b')).rejects.toMatchObject({ statusCode: 404 });
      await expect(register('tidak-ada')).rejects.toMatchObject({ statusCode: 404 });
      expect(store.courses.size).toBe(before);
    });

    it('sudah terdaftar -> 409; kuota MAX_COURSES penuh -> 403', async () => {
      withQuota('MAX_COURSES', 2);
      await expect(register('s-mtk')).rejects.toMatchObject({ statusCode: 409 });
      await expect(register('s-baru')).rejects.toMatchObject({ statusCode: 403 });
      expect(store.courses.size).toBe(3);
    });

    it('Strapi mati -> 503 dan tidak ada yang tersimpan', async () => {
      withQuota('MAX_COURSES', 10);
      content.unavailable = true;
      await expect(register('s-baru')).rejects.toMatchObject({ statusCode: 503 });
      expect(store.courses.size).toBe(3);
    });

    it('strapiCourseId dibatasi karakter aman supaya tidak bisa menyusupkan path', () => {
      expect(registerCourseSchema.safeParse({ strapiCourseId: 'abc123_-X' }).success).toBe(true);
      expect(registerCourseSchema.safeParse({ strapiCourseId: '../admin' }).success).toBe(false);
      expect(registerCourseSchema.safeParse({ strapiCourseId: 'a/b' }).success).toBe(false);
      expect(registerCourseSchema.safeParse({ strapiCourseId: 'a?b=1' }).success).toBe(false);
      expect(registerCourseSchema.safeParse({ strapiCourseId: '' }).success).toBe(false);
      expect(listCourseEnrollmentsQuerySchema.safeParse({ status: 'pending' }).success).toBe(false);
    });
  });

  describe('GetTenantDashboardUseCase (Summary Metrics)', () => {
    const dashboard = (tenantId = A) =>
      new GetTenantDashboardUseCase(enrollmentRepo as any, classRepo as any, userRepo as any, courseRepo as any).execute(tenantId);

    it('murid aktif dihitung per orang (bukan per enrollment), kelas berjalan, mentor aktif, dan total course', async () => {
      addEnrollment('e1', { studentId: 'siswa-1', courseId: 'mtk' });
      addEnrollment('e2', { studentId: 'siswa-1', courseId: 'ipa' });
      addEnrollment('e3', { studentId: 'siswa-2', courseId: 'mtk' });
      addEnrollment('e4', { studentId: 'siswa-3', status: 'dropped' });
      const cls = { tenantId: A, courseId: 'mtk', scheduleNote: null, startDate: null, endDate: null, createdAt: new Date() };
      store.classes.set('k1', { ...cls, id: 'k1', name: 'K1', status: 'active' });
      store.classes.set('k2', { ...cls, id: 'k2', name: 'K2', status: 'active' });
      store.classes.set('k3', { ...cls, id: 'k3', name: 'K3', status: 'completed' });

      expect(await dashboard()).toEqual({ activeStudents: 2, activeEnrollments: 3, ongoingClasses: 2, activeMentors: 1, totalCourses: 2 });
    });

    it('data tenant lain tidak ikut terhitung', async () => {
      addEnrollment('e-b', { tenantId: B, studentId: 'siswa-b', courseId: 'course-b' });
      store.classes.set('kb', { id: 'kb', tenantId: B, courseId: 'course-b', name: 'KB', status: 'active', scheduleNote: null, startDate: null, endDate: null, createdAt: new Date() });

      expect(await dashboard()).toEqual({ activeStudents: 0, activeEnrollments: 0, ongoingClasses: 0, activeMentors: 1, totalCourses: 2 });
      expect(await dashboard(B)).toEqual({ activeStudents: 1, activeEnrollments: 1, ongoingClasses: 1, activeMentors: 0, totalCourses: 1 });
    });
  });
});
