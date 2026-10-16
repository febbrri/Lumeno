import { describe, it, expect, beforeEach } from 'vitest';
import { CreateClassUseCase } from '@/application/use-cases/CreateClassUseCase';
import { ListClassesUseCase } from '@/application/use-cases/ListClassesUseCase';
import { GetClassUseCase } from '@/application/use-cases/GetClassUseCase';
import { UpdateClassUseCase } from '@/application/use-cases/UpdateClassUseCase';
import { ClassMentorsUseCase } from '@/application/use-cases/ClassMentorsUseCase';
import { ClassStudentsUseCase } from '@/application/use-cases/ClassStudentsUseCase';
import { ClassMilestonesUseCase } from '@/application/use-cases/ClassMilestonesUseCase';
import { EntitlementService } from '@/application/services/EntitlementService';
import {
  addClassMentorSchema,
  bulkStudentsSchema,
  createClassSchema,
  createMilestoneSchema,
  listClassesQuerySchema,
  reorderMilestonesSchema,
  updateClassSchema,
  updateMilestoneSchema,
} from '@/presentation/dtos/ClassDTO';
import {
  createFakeStore,
  FakeClassMilestoneRepository,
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

const A = 'tenant-a';
const B = 'tenant-b';
const NOW = new Date('2026-10-05T08:00:00Z');
const UUID = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

describe('Class Workspace (Tenant Admin)', () => {
  let store: FakeStore;
  let classRepo: FakeClassRepository;
  let milestoneRepo: FakeClassMilestoneRepository;
  let courseRepo: FakeCourseRepository;
  let enrollmentRepo: FakeEnrollmentRepository;
  let userRepo: FakeUserRepository;
  let content: FakeContentProvider;

  const noCache = { lookup: async () => ({ hit: null, slot: null }), store: async () => undefined, invalidateTenant: async () => undefined };
  const entitlement = () => new EntitlementService(new FakeEntitlementRepository(store) as any, noCache as any);

  const addUser = (id: string, tenantId: string, role: FakeUserRecord['role'], name: string, status: FakeUserRecord['status'] = 'active') => {
    store.usersByEmail.set(`${id}@test.id`, { id, tenantId, name, email: `${id}@test.id`, passwordHash: 'x', role, status, createdAt: new Date() });
  };
  const addCourse = (id: string, tenantId: string, name: string) =>
    store.courses.set(id, { id, tenantId, strapiCourseId: `s-${id}`, name, learningType: 'sequential', gradingStyle: null, createdAt: new Date() });

  const createUC = () => new CreateClassUseCase(classRepo as any, courseRepo as any, userRepo as any);
  const mentorsUC = () => new ClassMentorsUseCase(classRepo as any, userRepo as any);
  const studentsUC = () =>
    new ClassStudentsUseCase(classRepo as any, courseRepo as any, enrollmentRepo as any, userRepo as any, entitlement(), content, () => NOW);
  const milestonesUC = () => new ClassMilestonesUseCase(classRepo as any, milestoneRepo as any);
  const updateUC = () => new UpdateClassUseCase(classRepo as any, enrollmentRepo as any);

  const withStudentQuota = (limit: number) => {
    seedFeature(store, { code: 'MAX_ACTIVE_STUDENTS', name: 'Siswa', type: 'quantity' });
    seedPlan(store, { id: 'plan', name: 'Plan', price: 1, billingCycle: 'monthly' });
    seedPlanFeature(store, { planId: 'plan', featureCode: 'MAX_ACTIVE_STUDENTS', value: String(limit) });
    seedSubscription(store, { tenantId: A, planId: 'plan', status: 'active' });
  };

  beforeEach(() => {
    store = createFakeStore();
    classRepo = new FakeClassRepository(store);
    milestoneRepo = new FakeClassMilestoneRepository(store);
    courseRepo = new FakeCourseRepository(store);
    enrollmentRepo = new FakeEnrollmentRepository(store);
    userRepo = new FakeUserRepository(store);
    content = new FakeContentProvider();

    addUser('guru-1', A, 'teacher', 'Citra Guru');
    addUser('guru-2', A, 'teacher', 'Dimas Guru');
    addUser('guru-off', A, 'teacher', 'Guru Off', 'inactive');
    addUser('guru-b', B, 'teacher', 'Guru B');
    addUser('admin-1', A, 'tenant_admin', 'Budi Admin');
    addUser('siswa-1', A, 'student', 'Andi Siswa');
    addUser('siswa-2', A, 'student', 'Dewi Siswa');
    addUser('siswa-3', A, 'student', 'Eka Siswa');
    addUser('siswa-off', A, 'student', 'Fani Off', 'inactive');
    addUser('siswa-b', B, 'student', 'Siswa B');
    addCourse('mtk', A, 'Matematika');
    addCourse('ipa', A, 'IPA');
    addCourse('course-b', B, 'Course B');
    content.add({ id: 's-mtk', name: 'Matematika', tenantId: A, modules: 2, lessons: 5 });
    withStudentQuota(100);
  });

  describe('CreateClassUseCase (Create New Class)', () => {
    const base = { tenantId: A, name: 'Matematika Batch 1', courseId: 'mtk' };

    it('membuat kelas aktif dengan jadwal global dan alokasi mentor sekaligus', async () => {
      const startDate = new Date('2026-11-01T00:00:00Z');
      const endDate = new Date('2027-02-01T00:00:00Z');
      const created = await createUC().execute({ ...base, startDate, endDate, scheduleNote: 'Senin & Rabu 19.00', mentorIds: ['guru-1', 'guru-2'] });

      expect(created).toMatchObject({ tenantId: A, courseId: 'mtk', name: 'Matematika Batch 1', status: 'active', startDate, endDate, scheduleNote: 'Senin & Rabu 19.00' });
      expect((await classRepo.listMentors(created.id)).map((m) => m.mentorId).sort()).toEqual(['guru-1', 'guru-2']);
    });

    it('mentor dan jadwal opsional', async () => {
      const created = await createUC().execute(base);
      expect(created).toMatchObject({ startDate: null, endDate: null, scheduleNote: null });
      expect(await classRepo.countMentors(created.id)).toBe(0);
    });

    it('mentor duplikat di input dihitung satu', async () => {
      const created = await createUC().execute({ ...base, mentorIds: ['guru-1', 'guru-1'] });
      expect(await classRepo.countMentors(created.id)).toBe(1);
    });

    it('course tenant lain atau tidak ada -> 404, tidak ada kelas tersimpan', async () => {
      await expect(createUC().execute({ ...base, courseId: 'course-b' })).rejects.toMatchObject({ statusCode: 404 });
      await expect(createUC().execute({ ...base, courseId: 'gak-ada' })).rejects.toMatchObject({ statusCode: 404 });
      expect(store.classes.size).toBe(0);
    });

    it.each([
      ['mentor tenant lain', 'guru-b', 404],
      ['staff dipakai sebagai mentor', 'admin-1', 404],
      ['murid dipakai sebagai mentor', 'siswa-1', 404],
      ['id tidak ada', 'gak-ada', 404],
      ['mentor nonaktif', 'guru-off', 409],
    ])('%s ditolak (%i) dan kelas tidak dibuat', async (_label, mentorId, status) => {
      await expect(createUC().execute({ ...base, mentorIds: ['guru-1', mentorId] })).rejects.toMatchObject({ statusCode: status });
      expect(store.classes.size).toBe(0);
    });

    it('endDate yang tidak setelah startDate -> 400', async () => {
      const same = new Date('2026-11-01T00:00:00Z');
      await expect(createUC().execute({ ...base, startDate: same, endDate: same })).rejects.toMatchObject({ statusCode: 400 });
      expect(store.classes.size).toBe(0);
    });
  });

  describe('ListClassesUseCase (Active & Past Classes)', () => {
    const makeClass = (id: string, over: Partial<(typeof store.classes extends Map<string, infer V> ? V : never)>) =>
      store.classes.set(id, {
        id, tenantId: A, courseId: 'mtk', name: id, status: 'active', scheduleNote: null, startDate: null, endDate: null,
        createdAt: new Date('2026-09-01'), ...over,
      });
    const list = (over: Partial<Parameters<ListClassesUseCase['execute']>[0]> = {}) =>
      new ListClassesUseCase(classRepo as any).execute({ tenantId: A, ...over });

    beforeEach(() => {
      makeClass('Batch 1', { createdAt: new Date('2026-09-01') });
      makeClass('Batch 2', { createdAt: new Date('2026-09-10'), courseId: 'ipa' });
      makeClass('Batch Lama', { createdAt: new Date('2026-07-01'), status: 'completed' });
      makeClass('Kelas B', { tenantId: B, courseId: 'course-b', createdAt: new Date('2026-09-20') });
      store.classMentors.set('Batch 1', ['guru-1', 'guru-2']);
      store.enrollments.set('e1', { id: 'e1', tenantId: A, studentId: 'siswa-1', courseId: 'mtk', classId: 'Batch 1', mentorId: null, status: 'active', startDate: null, endDate: null, createdAt: new Date() });
      store.enrollments.set('e2', { id: 'e2', tenantId: A, studentId: 'siswa-2', courseId: 'mtk', classId: 'Batch 1', mentorId: null, status: 'dropped', startDate: null, endDate: null, createdAt: new Date() });
    });

    it('tab Active/Past: filter status, terbaru dulu, tanpa kelas tenant lain', async () => {
      expect((await list()).items.map((c) => c.id)).toEqual(['Batch 2', 'Batch 1', 'Batch Lama']);
      expect((await list({ status: 'active' })).items.map((c) => c.id)).toEqual(['Batch 2', 'Batch 1']);
      expect((await list({ status: 'completed' })).items.map((c) => c.id)).toEqual(['Batch Lama']);
    });

    it('counts untuk badge tab selalu total tenant walau daftar sedang difilter', async () => {
      const result = await list({ status: 'completed', search: 'zzz' });
      expect(result.items).toHaveLength(0);
      expect(result.counts).toEqual({ all: 3, active: 2, completed: 1 });
    });

    it('baris membawa nama course, nama mentor, dan jumlah murid aktif (dropped tidak dihitung)', async () => {
      const row = (await list()).items.find((c) => c.id === 'Batch 1')!;
      expect(row).toMatchObject({ courseName: 'Matematika', mentorNames: ['Citra Guru', 'Dimas Guru'], mentorCount: 2, activeStudents: 1 });
    });

    it('filter course, pencarian nama, dan pagination', async () => {
      expect((await list({ courseId: 'ipa' })).items.map((c) => c.id)).toEqual(['Batch 2']);
      expect((await list({ search: 'lama' })).items.map((c) => c.id)).toEqual(['Batch Lama']);
      const page2 = await list({ page: 2, limit: 2 });
      expect(page2.items.map((c) => c.id)).toEqual(['Batch Lama']);
      expect(page2.pagination).toEqual({ currentPage: 2, totalPages: 2, totalItems: 3, limit: 2 });
    });
  });

  describe('GetClassUseCase (tab Overview)', () => {
    it('detail kelas, course, dan hitungan mentor / milestone / murid per status', async () => {
      const created = await createUC().execute({ tenantId: A, name: 'Batch 1', courseId: 'mtk', mentorIds: ['guru-1'] });
      await milestonesUC().create(A, created.id, { title: 'UTS' });
      store.enrollments.set('e1', { id: 'e1', tenantId: A, studentId: 'siswa-1', courseId: 'mtk', classId: created.id, mentorId: null, status: 'active', startDate: null, endDate: null, createdAt: new Date() });
      store.enrollments.set('e2', { id: 'e2', tenantId: A, studentId: 'siswa-2', courseId: 'mtk', classId: created.id, mentorId: null, status: 'dropped', startDate: null, endDate: null, createdAt: new Date() });

      const overview = await new GetClassUseCase(classRepo as any, courseRepo as any, enrollmentRepo as any, milestoneRepo as any).execute(A, created.id);
      expect(overview.course).toMatchObject({ id: 'mtk', name: 'Matematika', learningType: 'sequential' });
      expect(overview.counts).toEqual({ mentors: 1, milestones: 1, students: { active: 1, completed: 0, dropped: 1 } });
    });

    it('kelas tenant lain atau tidak ada -> 404', async () => {
      const other = await classRepo.create({ tenantId: B, courseId: 'course-b', name: 'Kelas B', scheduleNote: null, startDate: null, endDate: null, mentorIds: [] });
      const uc = new GetClassUseCase(classRepo as any, courseRepo as any, enrollmentRepo as any, milestoneRepo as any);
      await expect(uc.execute(A, other.id)).rejects.toMatchObject({ statusCode: 404 });
      await expect(uc.execute(A, 'gak-ada')).rejects.toMatchObject({ statusCode: 404 });
    });
  });

  describe('UpdateClassUseCase (pengaturan kelas)', () => {
    let classId: string;
    beforeEach(async () => {
      classId = (await createUC().execute({ tenantId: A, name: 'Batch 1', courseId: 'mtk', startDate: new Date('2026-11-01T00:00:00Z'), endDate: new Date('2027-02-01T00:00:00Z') })).id;
    });

    it('mengubah nama, jadwal, dan catatan jadwal; bisa dikosongkan dengan null', async () => {
      const updated = await updateUC().execute({ tenantId: A, classId, name: 'Batch 1 Revisi', scheduleNote: 'Sabtu pagi', endDate: null });
      expect(updated).toMatchObject({ name: 'Batch 1 Revisi', scheduleNote: 'Sabtu pagi', endDate: null, courseId: 'mtk' });
    });

    it('validasi tanggal memakai gabungan nilai baru dan lama', async () => {
      await expect(updateUC().execute({ tenantId: A, classId, endDate: new Date('2026-10-01T00:00:00Z') })).rejects.toMatchObject({ statusCode: 400 });
      await expect(updateUC().execute({ tenantId: A, classId, startDate: new Date('2027-03-01T00:00:00Z') })).rejects.toMatchObject({ statusCode: 400 });
      expect((await classRepo.findById(classId))!.endDate).toEqual(new Date('2027-02-01T00:00:00Z'));
    });

    it('menyelesaikan kelas: murid aktif menjadi completed (kuota kembali), yang dropped tetap dropped', async () => {
      const base = { tenantId: A, courseId: 'mtk', classId, mentorId: null, startDate: null, endDate: null, createdAt: new Date() };
      store.enrollments.set('e1', { ...base, id: 'e1', studentId: 'siswa-1', status: 'active' });
      store.enrollments.set('e2', { ...base, id: 'e2', studentId: 'siswa-2', status: 'dropped' });
      store.enrollments.set('e3', { ...base, id: 'e3', studentId: 'siswa-3', classId: null, status: 'active' });

      const updated = await updateUC().execute({ tenantId: A, classId, status: 'completed' });

      expect(updated.status).toBe('completed');
      expect(store.enrollments.get('e1')!.status).toBe('completed');
      expect(store.enrollments.get('e2')!.status).toBe('dropped');
      expect(store.enrollments.get('e3')!.status).toBe('active');
      expect(await enrollmentRepo.countActiveByTenant(A)).toBe(1);
    });

    it('mengaktifkan kembali kelas tidak menghidupkan lagi enrollment yang sudah completed', async () => {
      store.enrollments.set('e1', { id: 'e1', tenantId: A, studentId: 'siswa-1', courseId: 'mtk', classId, mentorId: null, status: 'active', startDate: null, endDate: null, createdAt: new Date() });
      await updateUC().execute({ tenantId: A, classId, status: 'completed' });
      const reopened = await updateUC().execute({ tenantId: A, classId, status: 'active' });

      expect(reopened.status).toBe('active');
      expect(store.enrollments.get('e1')!.status).toBe('completed');
    });

    it('validasi gagal tidak menyelesaikan enrollment', async () => {
      store.enrollments.set('e1', { id: 'e1', tenantId: A, studentId: 'siswa-1', courseId: 'mtk', classId, mentorId: null, status: 'active', startDate: null, endDate: null, createdAt: new Date() });
      await expect(updateUC().execute({ tenantId: A, classId, status: 'completed', endDate: new Date('2020-01-01T00:00:00Z') })).rejects.toMatchObject({ statusCode: 400 });
      expect(store.enrollments.get('e1')!.status).toBe('active');
      expect((await classRepo.findById(classId))!.status).toBe('active');
    });

    it('kelas tenant lain -> 404 dan tidak berubah', async () => {
      const other = await classRepo.create({ tenantId: B, courseId: 'course-b', name: 'Kelas B', scheduleNote: null, startDate: null, endDate: null, mentorIds: [] });
      await expect(updateUC().execute({ tenantId: A, classId: other.id, name: 'Diretas' })).rejects.toMatchObject({ statusCode: 404 });
      expect((await classRepo.findById(other.id))!.name).toBe('Kelas B');
    });
  });

  describe('ClassMentorsUseCase (tab Mentors)', () => {
    let classId: string;
    beforeEach(async () => {
      classId = (await createUC().execute({ tenantId: A, name: 'Batch 1', courseId: 'mtk', mentorIds: ['guru-1'] })).id;
    });

    it('menambah mentor lalu mengembalikan daftar terbaru', async () => {
      const mentors = await mentorsUC().add(A, classId, 'guru-2');
      expect(mentors.map((m) => m.mentorId).sort()).toEqual(['guru-1', 'guru-2']);
    });

    it.each([
      ['mentor tenant lain', 'guru-b', 404],
      ['staff', 'admin-1', 404],
      ['id tidak ada', 'gak-ada', 404],
      ['mentor nonaktif', 'guru-off', 409],
      ['mentor yang sudah bertugas', 'guru-1', 409],
    ])('menambah %s -> %i', async (_label, mentorId, status) => {
      await expect(mentorsUC().add(A, classId, mentorId)).rejects.toMatchObject({ statusCode: status });
      expect(await classRepo.countMentors(classId)).toBe(1);
    });

    it('mengeluarkan mentor; yang tidak bertugas -> 404', async () => {
      expect(await mentorsUC().remove(A, classId, 'guru-1')).toEqual([]);
      await expect(mentorsUC().remove(A, classId, 'guru-1')).rejects.toMatchObject({ statusCode: 404 });
    });

    it('kelas tenant lain -> 404 untuk list, tambah, dan keluarkan', async () => {
      const other = await classRepo.create({ tenantId: B, courseId: 'course-b', name: 'Kelas B', scheduleNote: null, startDate: null, endDate: null, mentorIds: ['guru-b'] });
      await expect(mentorsUC().list(A, other.id)).rejects.toMatchObject({ statusCode: 404 });
      await expect(mentorsUC().add(A, other.id, 'guru-1')).rejects.toMatchObject({ statusCode: 404 });
      await expect(mentorsUC().remove(A, other.id, 'guru-b')).rejects.toMatchObject({ statusCode: 404 });
      expect(await classRepo.countMentors(other.id)).toBe(1);
    });
  });

  describe('ClassStudentsUseCase (tab Students: grid, bulk enroll, bulk kick)', () => {
    let classId: string;
    beforeEach(async () => {
      classId = (await createUC().execute({ tenantId: A, name: 'Batch 1', courseId: 'mtk', startDate: new Date('2026-11-01T00:00:00Z'), endDate: new Date('2027-02-01T00:00:00Z') })).id;
    });

    describe('bulk enroll', () => {
      it('mendaftarkan banyak murid sekaligus ke course kelas dengan tanggal kelas, tanpa mentor individual', async () => {
        const result = await studentsUC().bulkEnroll(A, classId, ['siswa-1', 'siswa-2']);

        expect(result.enrolled.map((e) => e.studentId).sort()).toEqual(['siswa-1', 'siswa-2']);
        expect(result.skipped).toEqual([]);
        const rows = [...store.enrollments.values()];
        expect(rows).toHaveLength(2);
        expect(rows.every((e) => e.classId === classId && e.courseId === 'mtk' && e.mentorId === null && e.status === 'active')).toBe(true);
        expect(rows[0]!.startDate).toEqual(new Date('2026-11-01T00:00:00Z'));
        expect(rows[0]!.endDate).toEqual(new Date('2027-02-01T00:00:00Z'));
      });

      it('kelas tanpa jadwal: tanggal mulai = sekarang', async () => {
        const open = await createUC().execute({ tenantId: A, name: 'Batch Terbuka', courseId: 'mtk' });
        await studentsUC().bulkEnroll(A, open.id, ['siswa-1']);
        expect([...store.enrollments.values()][0]!.startDate).toEqual(NOW);
      });

      it('murid yang tidak valid dilewati dengan alasan, yang valid tetap masuk', async () => {
        store.enrollments.set('lama', { id: 'lama', tenantId: A, studentId: 'siswa-3', courseId: 'mtk', classId: null, mentorId: 'guru-1', status: 'active', startDate: null, endDate: null, createdAt: new Date() });

        const result = await studentsUC().bulkEnroll(A, classId, ['siswa-1', 'siswa-b', 'guru-1', 'gak-ada', 'siswa-off', 'siswa-3']);

        expect(result.enrolled.map((e) => e.studentId)).toEqual(['siswa-1']);
        expect(Object.fromEntries(result.skipped.map((s) => [s.studentId, s.reason]))).toEqual({
          'siswa-b': 'not_found',
          'guru-1': 'not_found',
          'gak-ada': 'not_found',
          'siswa-off': 'inactive',
          'siswa-3': 'already_enrolled',
        });
      });

      it('murid yang sudah aktif di kelas yang sama dilewati; setelah di-kick bisa didaftarkan lagi', async () => {
        await studentsUC().bulkEnroll(A, classId, ['siswa-1']);
        expect((await studentsUC().bulkEnroll(A, classId, ['siswa-1'])).skipped).toEqual([{ studentId: 'siswa-1', reason: 'already_enrolled' }]);

        await studentsUC().bulkKick(A, classId, ['siswa-1']);
        expect((await studentsUC().bulkEnroll(A, classId, ['siswa-1'])).enrolled).toHaveLength(1);
      });

      it('ID ganda di input dihitung sekali', async () => {
        const result = await studentsUC().bulkEnroll(A, classId, ['siswa-1', 'siswa-1', 'siswa-1']);
        expect(result.enrolled).toHaveLength(1);
        expect(store.enrollments.size).toBe(1);
      });

      it('kuota tidak cukup untuk SEMUA yang layak -> 403 dan tidak ada yang tersimpan (all-or-nothing)', async () => {
        store = createFakeStore();
        classRepo = new FakeClassRepository(store);
        courseRepo = new FakeCourseRepository(store);
        enrollmentRepo = new FakeEnrollmentRepository(store);
        userRepo = new FakeUserRepository(store);
        addUser('siswa-1', A, 'student', 'Andi');
        addUser('siswa-2', A, 'student', 'Dewi');
        addUser('siswa-3', A, 'student', 'Eka');
        addCourse('mtk', A, 'Matematika');
        withStudentQuota(2);
        const cls = await createUC().execute({ tenantId: A, name: 'Batch', courseId: 'mtk' });

        await expect(studentsUC().bulkEnroll(A, cls.id, ['siswa-1', 'siswa-2', 'siswa-3'])).rejects.toMatchObject({ statusCode: 403 });
        expect(store.enrollments.size).toBe(0);

        await expect(studentsUC().bulkEnroll(A, cls.id, ['siswa-1', 'siswa-2'])).resolves.toBeDefined();
        expect(store.enrollments.size).toBe(2);
      });

      it('murid yang dilewati tidak ikut dihitung ke kuota', async () => {
        store = createFakeStore();
        classRepo = new FakeClassRepository(store);
        courseRepo = new FakeCourseRepository(store);
        enrollmentRepo = new FakeEnrollmentRepository(store);
        userRepo = new FakeUserRepository(store);
        addUser('siswa-1', A, 'student', 'Andi');
        addUser('siswa-off', A, 'student', 'Off', 'inactive');
        addCourse('mtk', A, 'Matematika');
        withStudentQuota(1);
        const cls = await createUC().execute({ tenantId: A, name: 'Batch', courseId: 'mtk' });

        const result = await studentsUC().bulkEnroll(A, cls.id, ['siswa-off', 'siswa-1']);
        expect(result.enrolled).toHaveLength(1);
      });

      it('kelas yang sudah selesai -> 409', async () => {
        await updateUC().execute({ tenantId: A, classId, status: 'completed' });
        await expect(studentsUC().bulkEnroll(A, classId, ['siswa-1'])).rejects.toMatchObject({ statusCode: 409 });
        expect(store.enrollments.size).toBe(0);
      });

      it('kelas tenant lain -> 404', async () => {
        const other = await classRepo.create({ tenantId: B, courseId: 'course-b', name: 'Kelas B', scheduleNote: null, startDate: null, endDate: null, mentorIds: [] });
        await expect(studentsUC().bulkEnroll(A, other.id, ['siswa-1'])).rejects.toMatchObject({ statusCode: 404 });
      });
    });

    describe('bulk kick', () => {
      beforeEach(async () => {
        await studentsUC().bulkEnroll(A, classId, ['siswa-1', 'siswa-2']);
      });

      it('mengeluarkan murid (status dropped, riwayat tetap ada) dan memisahkan yang bukan anggota', async () => {
        const result = await studentsUC().bulkKick(A, classId, ['siswa-1', 'siswa-3', 'gak-ada']);

        expect(result).toEqual({ kicked: ['siswa-1'], notEnrolled: ['siswa-3', 'gak-ada'] });
        const byStudent = new Map([...store.enrollments.values()].map((e) => [e.studentId, e.status]));
        expect(byStudent.get('siswa-1')).toBe('dropped');
        expect(byStudent.get('siswa-2')).toBe('active');
        expect(store.enrollments.size).toBe(2);
      });

      it('kuota kembali setelah kick', async () => {
        const before = await enrollmentRepo.countActiveByTenant(A);
        await studentsUC().bulkKick(A, classId, ['siswa-1', 'siswa-2']);
        expect(before).toBe(2);
        expect(await enrollmentRepo.countActiveByTenant(A)).toBe(0);
      });

      it('tidak menyentuh enrollment kelas lain milik murid yang sama', async () => {
        const otherClass = await createUC().execute({ tenantId: A, name: 'Batch Lain', courseId: 'ipa' });
        store.enrollments.set('lain', { id: 'lain', tenantId: A, studentId: 'siswa-1', courseId: 'ipa', classId: otherClass.id, mentorId: null, status: 'active', startDate: null, endDate: null, createdAt: new Date() });

        await studentsUC().bulkKick(A, classId, ['siswa-1']);
        expect(store.enrollments.get('lain')!.status).toBe('active');
      });

      it('kelas tenant lain -> 404 dan tidak ada yang dikeluarkan', async () => {
        const other = await classRepo.create({ tenantId: B, courseId: 'course-b', name: 'Kelas B', scheduleNote: null, startDate: null, endDate: null, mentorIds: [] });
        await expect(studentsUC().bulkKick(A, other.id, ['siswa-1'])).rejects.toMatchObject({ statusCode: 404 });
        expect([...store.enrollments.values()].every((e) => e.status === 'active')).toBe(true);
      });
    });

    describe('grid murid', () => {
      beforeEach(async () => {
        await studentsUC().bulkEnroll(A, classId, ['siswa-1', 'siswa-2', 'siswa-3']);
        const byStudent = new Map([...store.enrollments.values()].map((e) => [e.studentId, e.id]));
        store.completedLessons.set(byStudent.get('siswa-1')!, 5);
        store.completedLessons.set(byStudent.get('siswa-2')!, 2);
        await studentsUC().bulkKick(A, classId, ['siswa-3']);
      });

      it('menampilkan murid beserta persentase progres dari total lesson Strapi (5 dari 10 = 50%)', async () => {
        const result = await studentsUC().list({ tenantId: A, classId });
        const andi = result.items.find((r) => r.studentId === 'siswa-1')!;
        expect(andi.progress).toEqual({ completedLessons: 5, totalLessons: 10, percent: 50 });
        expect(result.progressAvailable).toBe(true);
        expect(result.items.map((r) => r.studentName)).toEqual(['Andi Siswa', 'Dewi Siswa', 'Eka Siswa']);
      });

      it('filter status dan pencarian', async () => {
        expect((await studentsUC().list({ tenantId: A, classId, status: 'dropped' })).items.map((r) => r.studentId)).toEqual(['siswa-3']);
        expect((await studentsUC().list({ tenantId: A, classId, status: 'active', search: 'dewi' })).items.map((r) => r.studentId)).toEqual(['siswa-2']);
      });

      it('Strapi tidak bisa dihubungi: grid tetap tampil, progres % null tapi jumlah lesson selesai tetap ada', async () => {
        content.courses.clear();
        content.unavailable = true;
        const result = await studentsUC().list({ tenantId: A, classId });

        expect(result.progressAvailable).toBe(false);
        expect(result.items.find((r) => r.studentId === 'siswa-1')!.progress).toEqual({ completedLessons: 5, totalLessons: null, percent: null });
      });

      it('syllabus milik tenant lain tidak dipakai untuk menghitung progres', async () => {
        content.add({ id: 's-mtk', name: 'Matematika', tenantId: B, modules: 1, lessons: 3 });
        const result = await studentsUC().list({ tenantId: A, classId });
        expect(result.progressAvailable).toBe(false);
      });

      it('pagination', async () => {
        const result = await studentsUC().list({ tenantId: A, classId, page: 2, limit: 2 });
        expect(result.items.map((r) => r.studentId)).toEqual(['siswa-3']);
        expect(result.pagination).toEqual({ currentPage: 2, totalPages: 2, totalItems: 3, limit: 2 });
      });

      it('kelas tenant lain -> 404', async () => {
        const other = await classRepo.create({ tenantId: B, courseId: 'course-b', name: 'Kelas B', scheduleNote: null, startDate: null, endDate: null, mentorIds: [] });
        await expect(studentsUC().list({ tenantId: A, classId: other.id })).rejects.toMatchObject({ statusCode: 404 });
      });
    });
  });

  describe('ClassMilestonesUseCase (tab Milestones)', () => {
    let classId: string;
    beforeEach(async () => {
      classId = (await createUC().execute({ tenantId: A, name: 'Batch 1', courseId: 'mtk' })).id;
    });

    it('milestone baru diberi urutan berikutnya secara otomatis', async () => {
      const a = await milestonesUC().create(A, classId, { title: 'Proyek 1', dueDate: new Date('2026-12-01T00:00:00Z') });
      const b = await milestonesUC().create(A, classId, { title: 'UTS', description: 'Bab 1-3' });

      expect([a.sortOrder, b.sortOrder]).toEqual([0, 1]);
      expect(a).toMatchObject({ classId, title: 'Proyek 1', description: null, dueDate: new Date('2026-12-01T00:00:00Z') });
      expect((await milestonesUC().list(A, classId)).map((m) => m.title)).toEqual(['Proyek 1', 'UTS']);
    });

    it('mengubah judul, deskripsi, dan tenggat; null mengosongkan', async () => {
      const m = await milestonesUC().create(A, classId, { title: 'UTS', description: 'lama', dueDate: new Date('2026-12-01T00:00:00Z') });
      const updated = await milestonesUC().update(A, classId, m.id, { title: 'UTS Revisi', description: null });
      expect(updated).toMatchObject({ title: 'UTS Revisi', description: null, dueDate: new Date('2026-12-01T00:00:00Z') });
    });

    it('menghapus milestone mengembalikan daftar sisa; id salah -> 404', async () => {
      const a = await milestonesUC().create(A, classId, { title: 'Satu' });
      await milestonesUC().create(A, classId, { title: 'Dua' });

      expect((await milestonesUC().remove(A, classId, a.id)).map((m) => m.title)).toEqual(['Dua']);
      await expect(milestonesUC().remove(A, classId, a.id)).rejects.toMatchObject({ statusCode: 404 });
    });

    it('mengurutkan ulang: harus memuat semua milestone tepat satu kali', async () => {
      const a = await milestonesUC().create(A, classId, { title: 'A' });
      const b = await milestonesUC().create(A, classId, { title: 'B' });
      const c = await milestonesUC().create(A, classId, { title: 'C' });

      expect((await milestonesUC().reorder(A, classId, [c.id, a.id, b.id])).map((m) => m.title)).toEqual(['C', 'A', 'B']);

      await expect(milestonesUC().reorder(A, classId, [a.id, b.id])).rejects.toMatchObject({ statusCode: 400 });
      await expect(milestonesUC().reorder(A, classId, [a.id, a.id, b.id])).rejects.toMatchObject({ statusCode: 400 });
      await expect(milestonesUC().reorder(A, classId, [a.id, b.id, 'asing'])).rejects.toMatchObject({ statusCode: 400 });
      expect((await milestonesUC().list(A, classId)).map((m) => m.title)).toEqual(['C', 'A', 'B']);
    });

    it('batas 50 milestone per kelas -> 409', async () => {
      for (let i = 0; i < 50; i++) await milestonesUC().create(A, classId, { title: `M${i}` });
      await expect(milestonesUC().create(A, classId, { title: 'Terlalu banyak' })).rejects.toMatchObject({ statusCode: 409 });
    });

    it('milestone kelas lain tidak bisa diubah/dihapus lewat kelas ini, dan kelas tenant lain -> 404', async () => {
      const otherClass = await createUC().execute({ tenantId: A, name: 'Batch 2', courseId: 'mtk' });
      const foreign = await milestonesUC().create(A, otherClass.id, { title: 'Milik kelas lain' });

      await expect(milestonesUC().update(A, classId, foreign.id, { title: 'Diretas' })).rejects.toMatchObject({ statusCode: 404 });
      await expect(milestonesUC().remove(A, classId, foreign.id)).rejects.toMatchObject({ statusCode: 404 });
      expect((await milestonesUC().list(A, otherClass.id))[0]!.title).toBe('Milik kelas lain');

      const tenantBClass = await classRepo.create({ tenantId: B, courseId: 'course-b', name: 'Kelas B', scheduleNote: null, startDate: null, endDate: null, mentorIds: [] });
      await expect(milestonesUC().create(A, tenantBClass.id, { title: 'X' })).rejects.toMatchObject({ statusCode: 404 });
      await expect(milestonesUC().list(A, tenantBClass.id)).rejects.toMatchObject({ statusCode: 404 });
    });
  });

  describe('Validasi input (DTO)', () => {
    it('create class: nama dan course wajib, tanggal dikonversi, mentorIds harus UUID', () => {
      const parsed = createClassSchema.parse({ name: '  Batch 1 ', courseId: UUID(1), startDate: '2026-11-01', mentorIds: [UUID(2)] });
      expect(parsed.name).toBe('Batch 1');
      expect(parsed.startDate).toBeInstanceOf(Date);

      expect(createClassSchema.safeParse({ courseId: UUID(1) }).success).toBe(false);
      expect(createClassSchema.safeParse({ name: 'Batch', courseId: 'bukan-uuid' }).success).toBe(false);
      expect(createClassSchema.safeParse({ name: 'Batch', courseId: UUID(1), mentorIds: ['x'] }).success).toBe(false);
      expect(createClassSchema.safeParse({ name: 'Batch', courseId: UUID(1), mentorIds: Array.from({ length: 21 }, (_, i) => UUID(i + 10)) }).success).toBe(false);
    });

    it('update class wajib minimal satu field dan course tidak bisa diganti', () => {
      expect(updateClassSchema.safeParse({}).success).toBe(false);
      expect(updateClassSchema.safeParse({ status: 'archived' }).success).toBe(false);
      expect(updateClassSchema.safeParse({ endDate: null }).success).toBe(true);
      expect('courseId' in updateClassSchema.parse({ name: 'Baru', courseId: UUID(1) })).toBe(false);
    });

    it('bulk students: 1 sampai 200 UUID', () => {
      expect(bulkStudentsSchema.safeParse({ studentIds: [] }).success).toBe(false);
      expect(bulkStudentsSchema.safeParse({ studentIds: ['x'] }).success).toBe(false);
      expect(bulkStudentsSchema.safeParse({ studentIds: [UUID(1)] }).success).toBe(true);
      expect(bulkStudentsSchema.safeParse({ studentIds: Array.from({ length: 200 }, (_, i) => UUID(i)) }).success).toBe(true);
      expect(bulkStudentsSchema.safeParse({ studentIds: Array.from({ length: 201 }, (_, i) => UUID(i)) }).success).toBe(false);
    });

    it('milestone: judul wajib, update minimal satu field, reorder berupa array UUID', () => {
      expect(createMilestoneSchema.safeParse({ title: ' ' }).success).toBe(false);
      expect(createMilestoneSchema.parse({ title: ' UTS ', dueDate: '2026-12-01' }).title).toBe('UTS');
      expect(updateMilestoneSchema.safeParse({}).success).toBe(false);
      expect(reorderMilestonesSchema.safeParse({ milestoneIds: [UUID(1), UUID(2)] }).success).toBe(true);
      expect(reorderMilestonesSchema.safeParse({ milestoneIds: ['x'] }).success).toBe(false);
    });

    it('mentor dan query list', () => {
      expect(addClassMentorSchema.safeParse({ mentorId: 'x' }).success).toBe(false);
      expect(listClassesQuerySchema.safeParse({ status: 'archived' }).success).toBe(false);
      expect(listClassesQuerySchema.parse({ status: 'completed', page: '2' })).toEqual({ status: 'completed', page: 2 });
    });
  });
});
