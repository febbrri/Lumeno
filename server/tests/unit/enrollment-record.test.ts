import { describe, it, expect, beforeEach } from 'vitest';
import { GetEnrollmentRecordUseCase } from '@/application/use-cases/GetEnrollmentRecordUseCase';
import { UpdateEnrollmentUseCase } from '@/application/use-cases/UpdateEnrollmentUseCase';
import { EntitlementService } from '@/application/services/EntitlementService';
import { computeProgress } from '@/domain/courseContent';
import { transferMentorSchema, updateEnrollmentDatesSchema, updateEnrollmentStatusSchema } from '@/presentation/dtos/EnrollmentDTO';
import {
  createFakeStore,
  FakeContentProvider,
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

describe('Enrollment Record (Tenant Admin)', () => {
  let store: FakeStore;
  let enrollmentRepo: FakeEnrollmentRepository;
  let userRepo: FakeUserRepository;
  let content: FakeContentProvider;

  const noCache = { lookup: async () => ({ hit: null, slot: null }), store: async () => undefined, invalidateTenant: async () => undefined };
  const addUser = (id: string, tenantId: string, role: FakeUserRecord['role'], name: string, status: FakeUserRecord['status'] = 'active') => {
    store.usersByEmail.set(`${id}@test.id`, { id, tenantId, name, email: `${id}@test.id`, passwordHash: 'x', role, status, createdAt: new Date() });
  };
  const addEnrollment = (id: string, over: Partial<Enrollment> = {}) =>
    store.enrollments.set(id, {
      id, tenantId: A, studentId: 'siswa-1', courseId: 'mtk', classId: null, mentorId: 'guru-1', status: 'active',
      startDate: new Date('2026-09-01T00:00:00Z'), endDate: new Date('2026-12-01T00:00:00Z'), createdAt: new Date('2026-09-01'), ...over,
    });

  const getUC = () => new GetEnrollmentRecordUseCase(enrollmentRepo as any, content);
  const updateUC = () =>
    new UpdateEnrollmentUseCase(enrollmentRepo as any, userRepo as any, new EntitlementService(new FakeEntitlementRepository(store) as any, noCache as any));

  const withStudentQuota = (limit: number) => {
    seedFeature(store, { code: 'MAX_ACTIVE_STUDENTS', name: 'Siswa', type: 'quantity' });
    seedPlan(store, { id: 'plan', name: 'Plan', price: 1, billingCycle: 'monthly' });
    seedPlanFeature(store, { planId: 'plan', featureCode: 'MAX_ACTIVE_STUDENTS', value: String(limit) });
    seedSubscription(store, { tenantId: A, planId: 'plan', status: 'active' });
  };

  beforeEach(() => {
    store = createFakeStore();
    enrollmentRepo = new FakeEnrollmentRepository(store);
    userRepo = new FakeUserRepository(store);
    content = new FakeContentProvider();

    addUser('siswa-1', A, 'student', 'Andi Siswa');
    addUser('siswa-2', A, 'student', 'Dewi Siswa');
    addUser('guru-1', A, 'teacher', 'Citra Guru');
    addUser('guru-2', A, 'teacher', 'Dimas Guru');
    addUser('guru-off', A, 'teacher', 'Guru Off', 'inactive');
    addUser('guru-b', B, 'teacher', 'Guru B');
    addUser('admin-1', A, 'tenant_admin', 'Budi Admin');
    store.courses.set('mtk', { id: 'mtk', tenantId: A, strapiCourseId: 's-mtk', name: 'Matematika', learningType: 'sequential', gradingStyle: null, createdAt: new Date() });
    content.add({ id: 's-mtk', name: 'Matematika', tenantId: A, modules: 2, lessons: 5 });
    withStudentQuota(100);
  });

  describe('GetEnrollmentRecordUseCase', () => {
    it('menampilkan siswa, course, mentor, tanggal personal, dan progres % dari total lesson Strapi', async () => {
      addEnrollment('e1');
      store.completedLessons.set('e1', 4);

      const detail = await getUC().execute(A, 'e1');

      expect(detail.enrollment).toMatchObject({
        id: 'e1', studentName: 'Andi Siswa', courseName: 'Matematika', mentorName: 'Citra Guru', classId: null, status: 'active',
        startDate: new Date('2026-09-01T00:00:00Z'), endDate: new Date('2026-12-01T00:00:00Z'),
      });
      expect(detail.progress).toEqual({ completedLessons: 4, totalLessons: 10, percent: 40 });
      expect(detail.progressAvailable).toBe(true);
      expect(JSON.stringify(detail)).not.toContain('strapiCourseId');
      expect(JSON.stringify(detail)).not.toContain('passwordHash');
    });

    it('enrollment kelas menampilkan nama kelasnya', async () => {
      store.classes.set('k1', { id: 'k1', tenantId: A, courseId: 'mtk', name: 'Batch 1', status: 'active', scheduleNote: null, startDate: null, endDate: null, createdAt: new Date() });
      addEnrollment('e1', { classId: 'k1', mentorId: null });
      const detail = await getUC().execute(A, 'e1');
      expect(detail.enrollment).toMatchObject({ classId: 'k1', className: 'Batch 1', mentorName: null });
    });

    it('Strapi mati: halaman tetap tampil, % null, jumlah lesson selesai tetap ada', async () => {
      addEnrollment('e1');
      store.completedLessons.set('e1', 4);
      content.unavailable = true;

      const detail = await getUC().execute(A, 'e1');
      expect(detail.progress).toEqual({ completedLessons: 4, totalLessons: null, percent: null });
      expect(detail.progressAvailable).toBe(false);
    });

    it('lesson selesai melebihi total (lesson dihapus di CMS) dibatasi 100%', async () => {
      addEnrollment('e1');
      store.completedLessons.set('e1', 25);
      expect((await getUC().execute(A, 'e1')).progress.percent).toBe(100);
    });

    it('enrollment tenant lain atau tidak ada -> 404', async () => {
      addEnrollment('e-b', { tenantId: B });
      await expect(getUC().execute(A, 'e-b')).rejects.toMatchObject({ statusCode: 404 });
      await expect(getUC().execute(A, 'gak-ada')).rejects.toMatchObject({ statusCode: 404 });
    });
  });

  describe('computeProgress', () => {
    it('pembulatan satu desimal; total 0 atau tidak diketahui -> null', () => {
      expect(computeProgress(1, 3).percent).toBe(33.3);
      expect(computeProgress(2, 3).percent).toBe(66.7);
      expect(computeProgress(0, 10).percent).toBe(0);
      expect(computeProgress(3, 0).percent).toBeNull();
      expect(computeProgress(3, null).percent).toBeNull();
    });
  });

  describe('edit tanggal personal', () => {
    beforeEach(() => addEnrollment('e1'));

    it('mengubah salah satu atau kedua tanggal, null mengosongkan', async () => {
      const a = await updateUC().updateDates(A, 'e1', { endDate: new Date('2027-01-01T00:00:00Z') });
      expect(a.endDate).toEqual(new Date('2027-01-01T00:00:00Z'));
      expect(a.startDate).toEqual(new Date('2026-09-01T00:00:00Z'));

      const b = await updateUC().updateDates(A, 'e1', { endDate: null });
      expect(b.endDate).toBeNull();
    });

    it('validasi memakai gabungan nilai baru dan lama', async () => {
      await expect(updateUC().updateDates(A, 'e1', { endDate: new Date('2026-08-01T00:00:00Z') })).rejects.toMatchObject({ statusCode: 400 });
      await expect(updateUC().updateDates(A, 'e1', { startDate: new Date('2027-05-01T00:00:00Z') })).rejects.toMatchObject({ statusCode: 400 });
      expect(store.enrollments.get('e1')!.endDate).toEqual(new Date('2026-12-01T00:00:00Z'));
    });

    it('enrollment tenant lain -> 404 dan tidak berubah', async () => {
      addEnrollment('e-b', { tenantId: B });
      await expect(updateUC().updateDates(A, 'e-b', { endDate: null })).rejects.toMatchObject({ statusCode: 404 });
      expect(store.enrollments.get('e-b')!.endDate).not.toBeNull();
    });
  });

  describe('Transfer Mentor', () => {
    beforeEach(() => addEnrollment('e1'));

    it('memindahkan ke mentor aktif lain di tenant yang sama', async () => {
      const record = await updateUC().transferMentor(A, 'e1', 'guru-2');
      expect(record).toMatchObject({ mentorId: 'guru-2', mentorName: 'Dimas Guru', studentId: 'siswa-1', status: 'active' });
    });

    it('mentor yang sama -> 409', async () => {
      await expect(updateUC().transferMentor(A, 'e1', 'guru-1')).rejects.toMatchObject({ statusCode: 409 });
    });

    it.each([
      ['mentor tenant lain', 'guru-b', 404],
      ['staff', 'admin-1', 404],
      ['murid', 'siswa-2', 404],
      ['id tidak ada', 'gak-ada', 404],
      ['mentor nonaktif', 'guru-off', 409],
    ])('tujuan %s -> %i dan mentor lama tetap', async (_label, mentorId, status) => {
      await expect(updateUC().transferMentor(A, 'e1', mentorId)).rejects.toMatchObject({ statusCode: status });
      expect(store.enrollments.get('e1')!.mentorId).toBe('guru-1');
    });

    it('enrollment yang sudah completed/dropped tidak bisa dipindah mentornya -> 409', async () => {
      addEnrollment('e-done', { status: 'completed' });
      addEnrollment('e-drop', { status: 'dropped' });
      await expect(updateUC().transferMentor(A, 'e-done', 'guru-2')).rejects.toMatchObject({ statusCode: 409 });
      await expect(updateUC().transferMentor(A, 'e-drop', 'guru-2')).rejects.toMatchObject({ statusCode: 409 });
    });

    it('enrollment kelas kelompok tidak bisa dipindah mentor individual -> 409', async () => {
      addEnrollment('e-kelas', { classId: 'k1', mentorId: null });
      await expect(updateUC().transferMentor(A, 'e-kelas', 'guru-2')).rejects.toMatchObject({ statusCode: 409 });
      expect(store.enrollments.get('e-kelas')!.mentorId).toBeNull();
    });

    it('enrollment tenant lain -> 404', async () => {
      addEnrollment('e-b', { tenantId: B, mentorId: 'guru-b' });
      await expect(updateUC().transferMentor(A, 'e-b', 'guru-2')).rejects.toMatchObject({ statusCode: 404 });
      expect(store.enrollments.get('e-b')!.mentorId).toBe('guru-b');
    });
  });

  describe('Status enrollment individual (selesai / berhenti / aktifkan lagi)', () => {
    beforeEach(() => addEnrollment('e1'));

    it('completed dan dropped membebaskan kuota siswa aktif', async () => {
      expect(await enrollmentRepo.countActiveByTenant(A)).toBe(1);
      await updateUC().updateStatus(A, 'e1', 'completed');
      expect(await enrollmentRepo.countActiveByTenant(A)).toBe(0);

      addEnrollment('e2');
      await updateUC().updateStatus(A, 'e2', 'dropped');
      expect(store.enrollments.get('e2')!.status).toBe('dropped');
    });

    it('status yang sama tidak error', async () => {
      expect((await updateUC().updateStatus(A, 'e1', 'active')).status).toBe('active');
    });

    it('mengaktifkan kembali: lolos jika kuota ada, murid aktif, dan tidak ada enrollment aktif lain di course itu', async () => {
      await updateUC().updateStatus(A, 'e1', 'dropped');
      expect((await updateUC().updateStatus(A, 'e1', 'active')).status).toBe('active');
    });

    it('mengaktifkan kembali ditolak jika murid sudah punya enrollment aktif lain di course yang sama -> 409', async () => {
      await updateUC().updateStatus(A, 'e1', 'completed');
      addEnrollment('e-baru');
      await expect(updateUC().updateStatus(A, 'e1', 'active')).rejects.toMatchObject({ statusCode: 409 });
      expect(store.enrollments.get('e1')!.status).toBe('completed');
    });

    it('mengaktifkan kembali ditolak jika murid nonaktif -> 409', async () => {
      await updateUC().updateStatus(A, 'e1', 'dropped');
      store.usersByEmail.set('siswa-1@test.id', { ...store.usersByEmail.get('siswa-1@test.id')!, status: 'inactive' });
      await expect(updateUC().updateStatus(A, 'e1', 'active')).rejects.toMatchObject({ statusCode: 409 });
    });

    it('mengaktifkan kembali ditolak jika kuota penuh -> 403', async () => {
      store = createFakeStore();
      enrollmentRepo = new FakeEnrollmentRepository(store);
      userRepo = new FakeUserRepository(store);
      addUser('siswa-1', A, 'student', 'Andi');
      addUser('siswa-2', A, 'student', 'Dewi');
      withStudentQuota(1);
      addEnrollment('e1', { status: 'dropped', courseId: 'mtk' });
      addEnrollment('e2', { studentId: 'siswa-2', courseId: 'mtk' });

      await expect(updateUC().updateStatus(A, 'e1', 'active')).rejects.toMatchObject({ statusCode: 403 });
      expect(store.enrollments.get('e1')!.status).toBe('dropped');
    });

    it('enrollment kelas diubah lewat Class Workspace, bukan endpoint ini -> 409', async () => {
      addEnrollment('e-kelas', { classId: 'k1', mentorId: null });
      await expect(updateUC().updateStatus(A, 'e-kelas', 'dropped')).rejects.toMatchObject({ statusCode: 409 });
      expect(store.enrollments.get('e-kelas')!.status).toBe('active');
    });

    it('enrollment tenant lain -> 404', async () => {
      addEnrollment('e-b', { tenantId: B });
      await expect(updateUC().updateStatus(A, 'e-b', 'dropped')).rejects.toMatchObject({ statusCode: 404 });
      expect(store.enrollments.get('e-b')!.status).toBe('active');
    });
  });

  describe('Validasi input (DTO)', () => {
    it('edit tanggal: minimal satu field, tanggal valid, null boleh', () => {
      expect(updateEnrollmentDatesSchema.safeParse({}).success).toBe(false);
      expect(updateEnrollmentDatesSchema.safeParse({ endDate: 'kemarin sore' }).success).toBe(false);
      expect(updateEnrollmentDatesSchema.safeParse({ endDate: null }).success).toBe(true);
      expect(updateEnrollmentDatesSchema.parse({ startDate: '2026-11-01' }).startDate).toBeInstanceOf(Date);
    });

    it('transfer mentor butuh UUID; status hanya active/completed/dropped', () => {
      expect(transferMentorSchema.safeParse({ mentorId: 'x' }).success).toBe(false);
      expect(updateEnrollmentStatusSchema.safeParse({ status: 'paused' }).success).toBe(false);
      expect(updateEnrollmentStatusSchema.safeParse({ status: 'completed' }).success).toBe(true);
    });
  });
});
