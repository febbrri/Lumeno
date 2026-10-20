import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { randomUUID } from 'crypto';

const url = process.env.TEST_DATABASE_URL;

describe.skipIf(!url)('Repository learning (MySQL nyata)', () => {
  let database: typeof import('@/src/infrastructure/db/index').db;
  let s: typeof import('@/src/infrastructure/db/schema');
  let repos: {
    curriculum: import('@/infrastructure/repositories/CurriculumRepository').CurriculumRepository;
    progress: import('@/infrastructure/repositories/ProgressRepository').ProgressRepository;
    submissions: import('@/infrastructure/repositories/SubmissionRepository').SubmissionRepository;
    reports: import('@/infrastructure/repositories/ReportCardRepository').ReportCardRepository;
    context: import('@/infrastructure/repositories/LearningContextRepository').LearningContextRepository;
  };

  const tenantId = randomUUID();
  const otherTenantId = randomUUID();
  const ids = {
    admin: randomUUID(), teacherA: randomUUID(), teacherB: randomUUID(), student1: randomUUID(), student2: randomUUID(),
    course: randomUUID(), classA: randomUUID(), classB: randomUUID(), enrollA: randomUUID(), enrollB: randomUUID(), enrollPrivate: randomUUID(),
  };
  const tag = randomUUID().slice(0, 8);

  beforeAll(async () => {
    process.env.DATABASE_URL = url!;
    const dbModule = await import('@/src/infrastructure/db/index');
    database = dbModule.db;
    s = await import('@/src/infrastructure/db/schema');
    repos = {
      curriculum: new (await import('@/infrastructure/repositories/CurriculumRepository')).CurriculumRepository(),
      progress: new (await import('@/infrastructure/repositories/ProgressRepository')).ProgressRepository(),
      submissions: new (await import('@/infrastructure/repositories/SubmissionRepository')).SubmissionRepository(),
      reports: new (await import('@/infrastructure/repositories/ReportCardRepository')).ReportCardRepository(),
      context: new (await import('@/infrastructure/repositories/LearningContextRepository')).LearningContextRepository(),
    };

    const db = database!;
    await db.insert(s.tenants).values([
      { id: tenantId, name: `T ${tag}`, slug: `t-${tag}` },
      { id: otherTenantId, name: `O ${tag}`, slug: `o-${tag}` },
    ]);
    const user = (id: string, name: string, role: 'tenant_admin' | 'teacher' | 'student') => ({
      id, tenantId, name, email: `${id}@test.id`, passwordHash: 'x', role,
    });
    await db.insert(s.users).values([
      user(ids.admin, 'Admin', 'tenant_admin'), user(ids.teacherA, 'Guru A', 'teacher'), user(ids.teacherB, 'Guru B', 'teacher'),
      user(ids.student1, 'Siswa Satu', 'student'), user(ids.student2, 'Siswa Dua', 'student'),
    ]);
    await db.insert(s.courses).values({ id: ids.course, tenantId, strapiCourseId: `sc-${tag}`, name: 'Matematika', status: 'published', totalLessons: 4 });
    await db.insert(s.classes).values([
      { id: ids.classA, tenantId, courseId: ids.course, name: 'Kelas A', teacherId: ids.teacherA },
      { id: ids.classB, tenantId, courseId: ids.course, name: 'Kelas B' },
    ]);
    await db.insert(s.classMentors).values([{ classId: ids.classB, mentorId: ids.teacherB }]);
    await db.insert(s.enrollments).values([
      { id: ids.enrollA, tenantId, studentId: ids.student1, courseId: ids.course, classId: ids.classA, status: 'active' },
      { id: ids.enrollB, tenantId, studentId: ids.student2, courseId: ids.course, classId: ids.classB, status: 'active' },
      { id: ids.enrollPrivate, tenantId, studentId: ids.student1, courseId: ids.course, mentorId: ids.teacherA, status: 'active' },
    ]);
  });

  afterAll(async () => {
    if (!database) return;
    const db = database;
    const { eq, inArray } = await import('drizzle-orm');
    const enrollIds = [ids.enrollA, ids.enrollB, ids.enrollPrivate];
    await db.delete(s.reportCards).where(inArray(s.reportCards.enrollmentId, enrollIds));
    await db.delete(s.submissions).where(inArray(s.submissions.enrollmentId, enrollIds));
    await db.delete(s.studentProgress).where(inArray(s.studentProgress.enrollmentId, enrollIds));
    await db.delete(s.enrollments).where(eq(s.enrollments.tenantId, tenantId));
    await db.delete(s.classMentors).where(inArray(s.classMentors.classId, [ids.classA, ids.classB]));
    await db.delete(s.classes).where(eq(s.classes.tenantId, tenantId));
    await db.delete(s.courses).where(eq(s.courses.tenantId, tenantId));
    await db.delete(s.users).where(eq(s.users.tenantId, tenantId));
    await db.delete(s.tenants).where(inArray(s.tenants.id, [tenantId, otherTenantId]));
  });

  describe('ProgressRepository', () => {
    it('markInProgress tidak menurunkan lesson yang sudah selesai; markCompleted idempotent dan mempertahankan skor lama', async () => {
      await repos.progress.markInProgress(ids.enrollA, 'l1');
      expect((await repos.progress.listByEnrollment(ids.enrollA))[0]).toMatchObject({ lessonId: 'l1', status: 'in_progress' });

      await repos.progress.markCompleted({ enrollmentId: ids.enrollA, lessonId: 'l1', score: 80 });
      await repos.progress.markInProgress(ids.enrollA, 'l1');
      await repos.progress.markCompleted({ enrollmentId: ids.enrollA, lessonId: 'l1' });

      const rows = await repos.progress.listByEnrollment(ids.enrollA);
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({ status: 'completed', score: 80 });
      expect(rows[0]!.completedAt).toBeInstanceOf(Date);
    });

    it('listByEnrollments dengan daftar kosong mengembalikan array kosong', async () => {
      expect(await repos.progress.listByEnrollments([])).toEqual([]);
    });
  });

  describe('SubmissionRepository', () => {
    it('antrean grading dibatasi scope teacher: hanya tugas dari kelas/murid privat yang diampu', async () => {
      const base = { tenantId, lessonId: 'task-1', kind: 'assignment' as const, attempt: 1, status: 'submitted' as const, textContent: 'jawaban' };
      const a = await repos.submissions.create({ ...base, enrollmentId: ids.enrollA });
      const b = await repos.submissions.create({ ...base, enrollmentId: ids.enrollB });
      const p = await repos.submissions.create({ ...base, enrollmentId: ids.enrollPrivate });

      const teacherA = await repos.submissions.listQueue(tenantId, { teacherId: ids.teacherA }, { status: 'submitted', page: 1, limit: 20 });
      expect(teacherA.items.map((i) => i.id).sort()).toEqual([a.id, p.id].sort());

      const teacherB = await repos.submissions.listQueue(tenantId, { teacherId: ids.teacherB }, { status: 'submitted', page: 1, limit: 20 });
      expect(teacherB.items.map((i) => i.id)).toEqual([b.id]);

      const admin = await repos.submissions.listQueue(tenantId, { teacherId: null }, { status: 'submitted', page: 1, limit: 20 });
      expect(admin.total).toBe(3);
      expect(await repos.submissions.countPending(tenantId, { teacherId: ids.teacherA })).toBe(2);
      expect(await repos.submissions.countPending(otherTenantId, { teacherId: null })).toBe(0);
    });

    it('findNextPending melewati submission yang dikecualikan; applyGrade mengeluarkan item dari antrean', async () => {
      const queue = await repos.submissions.listQueue(tenantId, { teacherId: ids.teacherA }, { status: 'submitted', page: 1, limit: 20 });
      const [first, second] = queue.items;
      expect(await repos.submissions.findNextPending(tenantId, { teacherId: ids.teacherA }, {}, first!.id)).toBe(second!.id);

      const graded = await repos.submissions.applyGrade(first!.id, { score: 85, maxScore: 100, feedback: '<p>Bagus</p>', gradedBy: ids.teacherA });
      expect(graded).toMatchObject({ status: 'graded', score: 85, maxScore: 100, gradedBy: ids.teacherA });
      expect(graded.gradedAt).toBeInstanceOf(Date);
      expect(await repos.submissions.countPending(tenantId, { teacherId: ids.teacherA })).toBe(1);

      const recent = await repos.submissions.listRecentFeedback(tenantId, ids.student1, 5);
      expect(recent).toHaveLength(1);
      expect(recent[0]).toMatchObject({ id: first!.id, feedback: '<p>Bagus</p>', status: 'graded' });
      expect(await repos.submissions.listRecentFeedback(tenantId, ids.student2, 5)).toHaveLength(0);
    });

    it('findById menghormati batas tenant', async () => {
      const queue = await repos.submissions.listQueue(tenantId, { teacherId: null }, { page: 1, limit: 5 });
      const id = queue.items[0]!.id;
      expect(await repos.submissions.findById(tenantId, id)).not.toBeNull();
      expect(await repos.submissions.findById(otherTenantId, id)).toBeNull();
    });

    it('percobaan kuis berurutan (attempt) tidak boleh ganda untuk enrollment+lesson yang sama', async () => {
      const quiz = { tenantId, enrollmentId: ids.enrollA, lessonId: 'quiz-1', kind: 'quiz' as const, status: 'graded' as const, score: 40, maxScore: 100, passed: false };
      await repos.submissions.create({ ...quiz, attempt: 1 });
      await expect(repos.submissions.create({ ...quiz, attempt: 1 })).rejects.toThrow();
      await repos.submissions.create({ ...quiz, attempt: 2, score: 90, passed: true });
      const all = await repos.submissions.listByEnrollment(ids.enrollA);
      expect(all.filter((x) => x.lessonId === 'quiz-1')).toHaveLength(2);
    });
  });

  describe('LearningContextRepository', () => {
    it('findEnrollment memuat konteks lengkap termasuk mentor kelas, dan menolak tenant lain', async () => {
      const ctx = await repos.context.findEnrollment(tenantId, ids.enrollB);
      expect(ctx).toMatchObject({ studentName: 'Siswa Dua', courseName: 'Matematika', courseStatus: 'published', className: 'Kelas B' });
      expect(ctx!.classMentorIds).toEqual([ids.teacherB]);
      expect(await repos.context.findEnrollment(otherTenantId, ids.enrollB)).toBeNull();

      const classA = await repos.context.findEnrollment(tenantId, ids.enrollA);
      expect(classA!.classMentorIds).toEqual([ids.teacherA]);
    });

    it('listStudentEnrollments hanya milik murid tsb', async () => {
      const list = await repos.context.listStudentEnrollments(tenantId, ids.student1);
      expect(list.map((e) => e.id).sort()).toEqual([ids.enrollA, ids.enrollPrivate].sort());
    });

    it('listScopeEnrollments menghitung progres, aktivitas terakhir, kuis gagal, dan tugas menunggu', async () => {
      const rows = await repos.context.listScopeEnrollments(tenantId, { teacherId: ids.teacherA }, { status: 'active' });
      const rowA = rows.find((r) => r.enrollmentId === ids.enrollA)!;
      expect(rows.map((r) => r.enrollmentId).sort()).toEqual([ids.enrollA, ids.enrollPrivate].sort());
      expect(rowA.completedLessons).toBe(1);
      expect(rowA.lastActivityAt).toBeInstanceOf(Date);
      expect(rowA.failedQuizzes).toBe(0);
      expect(rowA.totalLessons).toBe(4);

      const individual = await repos.context.listScopeEnrollments(tenantId, { teacherId: null }, { individualOnly: true });
      expect(individual.map((r) => r.enrollmentId)).toEqual([ids.enrollPrivate]);
    });

    it('listScopeClasses membatasi kelas sesuai teacher dan menghitung murid aktif', async () => {
      const a = await repos.context.listScopeClasses(tenantId, { teacherId: ids.teacherA });
      expect(a.map((c) => c.name)).toEqual(['Kelas A']);
      expect(a[0]).toMatchObject({ activeStudents: 1, courseName: 'Matematika' });
      const b = await repos.context.listScopeClasses(tenantId, { teacherId: ids.teacherB });
      expect(b.map((c) => c.name)).toEqual(['Kelas B']);
      expect((await repos.context.listScopeClasses(tenantId, { teacherId: null })).length).toBe(2);
    });
  });

  describe('ReportCardRepository', () => {
    it('saveDraft membuat lalu memperbarui satu rapor per enrollment, publish mengubah status', async () => {
      const first = await repos.reports.saveDraft({ tenantId, enrollmentId: ids.enrollA, gradingStyle: 'milestone', finalScore: 82.5, mentorNotes: 'Baik', metadata: { a: 1 }, issuedBy: ids.teacherA });
      const second = await repos.reports.saveDraft({ tenantId, enrollmentId: ids.enrollA, gradingStyle: 'milestone', finalScore: 90, mentorNotes: 'Sangat baik', metadata: { a: 2, nested: { ok: true } }, issuedBy: ids.teacherA });
      expect(second.id).toBe(first.id);
      expect(second).toMatchObject({ status: 'draft', finalScore: 90, metadata: { a: 2, nested: { ok: true } } });

      expect(await repos.reports.listPublishedForStudent(tenantId, ids.student1)).toHaveLength(0);
      const published = await repos.reports.publish(first.id, { issuedBy: ids.teacherA, finalScore: 90, metadata: { final: true } });
      expect(published.status).toBe('published');
      expect(published.publishedAt).toBeInstanceOf(Date);

      const list = await repos.reports.listPublishedForStudent(tenantId, ids.student1);
      expect(list).toHaveLength(1);
      expect(list[0]).toMatchObject({ courseName: 'Matematika', className: 'Kelas A' });
      expect(await repos.reports.listPublishedForStudent(tenantId, ids.student2)).toHaveLength(0);
    });
  });

  describe('CurriculumRepository', () => {
    it('membuat course draft, mengubah info/status/aturan nilai, dan mendaftar dengan filter', async () => {
      const created = await repos.curriculum.create({ tenantId, strapiCourseId: `new-${tag}`, name: 'Fisika Dasar', learningType: 'free_roam', thumbnailUrl: null });
      expect(created).toMatchObject({ status: 'draft', totalLessons: 0, learningType: 'free_roam', gradingRules: {} });

      const renamed = await repos.curriculum.update(created.id, { name: 'Fisika Lanjut', thumbnailUrl: 'http://x/y.png' });
      expect(renamed).toMatchObject({ name: 'Fisika Lanjut', thumbnailUrl: 'http://x/y.png' });

      const rules = { milestone: { items: [{ lessonId: 'a', weight: 60 }, { lessonId: 'b', weight: 40 }] } };
      const withRules = await repos.curriculum.setGradingRules(created.id, 'milestone', rules);
      expect(withRules.gradingStyle).toBe('milestone');
      expect(withRules.gradingRules).toEqual(rules);

      expect((await repos.curriculum.setStatus(created.id, 'published')).status).toBe('published');
      await repos.curriculum.setTotalLessons(created.id, 7);

      const drafts = await repos.curriculum.listByTenant({ tenantId, status: 'published', search: 'Fisika', page: 1, limit: 10 });
      expect(drafts.items.map((c) => c.name)).toEqual(['Fisika Lanjut']);
      expect(drafts.items[0]!.totalLessons).toBe(7);

      const restricted = await repos.curriculum.listByTenant({ tenantId, onlyCourseIds: [ids.course], page: 1, limit: 10 });
      expect(restricted.items.map((c) => c.id)).toEqual([ids.course]);
      expect(restricted.items[0]).toMatchObject({ activeEnrollments: 3, classCount: 2 });
      expect(drafts.items[0]).toMatchObject({ activeEnrollments: 0, classCount: 0 });
      expect((await repos.curriculum.listByTenant({ tenantId, onlyCourseIds: [], page: 1, limit: 10 })).totalItems).toBe(0);

      await repos.curriculum.remove(created.id);
      expect(await repos.curriculum.findById(created.id)).toBeNull();
    });

    it('listAssignedCourseIds, getUsage, dan hasLearnerActivity', async () => {
      expect(await repos.curriculum.listAssignedCourseIds(tenantId, ids.teacherA)).toEqual([ids.course]);
      expect(await repos.curriculum.listAssignedCourseIds(tenantId, ids.student2)).toEqual([]);

      const usage = await repos.curriculum.getUsage(tenantId, ids.course);
      expect(usage.individualEnrollments).toBe(1);
      expect(usage.classes.map((c) => [c.className, c.activeStudents])).toEqual([['Kelas A', 1], ['Kelas B', 1]]);
      expect(usage.classes.map((c) => c.className)).toEqual(['Kelas A', 'Kelas B']);
      expect(usage.classes.find((c) => c.className === 'Kelas B')!.mentorNames).toEqual(['Guru B']);

      expect(await repos.curriculum.hasLearnerActivity(ids.course)).toBe(true);
      expect(await repos.curriculum.hasLearnerActivity(ids.course, ['l1'])).toBe(true);
      expect(await repos.curriculum.hasLearnerActivity(ids.course, ['tidak-ada'])).toBe(false);
      expect(await repos.curriculum.hasLearnerActivity(ids.course, [])).toBe(false);
    });
  });
});
