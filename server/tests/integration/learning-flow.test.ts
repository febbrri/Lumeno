import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { randomUUID } from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import type { AddressInfo } from 'net';
import type { Server } from 'http';
import { startFakeStrapi } from '../helpers/fakeStrapiServer';
import type { FakeStrapi } from '../helpers/fakeStrapiServer';

const url = process.env.TEST_DATABASE_URL;
const STRAPI_TOKEN = 'token-strapi-uji';

type Role = 'tenant_admin' | 'curriculum' | 'teacher' | 'student';

describe.skipIf(!url)('Alur pembelajaran end-to-end (Curriculum -> Student -> Teacher -> Rapor)', () => {
  let server: Server;
  let base: string;
  let strapi: FakeStrapi;
  let storageDir: string;
  let s: typeof import('@/src/infrastructure/db/schema');
  let signToken: (user: { id: string; name: string; email: string; tenantId: string | null; tenantSlug: string | null; role: any }) => string;

  const tag = randomUUID().slice(0, 8);
  const tenantId = randomUUID();
  const otherTenantId = randomUUID();
  const id = {
    admin: randomUUID(), curriculum: randomUUID(), teacher: randomUUID(), teacher2: randomUUID(),
    student: randomUUID(), student2: randomUUID(), otherTeacher: randomUUID(),
    class: randomUUID(), enroll: randomUUID(), enroll2: randomUUID(), plan: randomUUID(),
  };
  const roleOf: Record<string, Role> = {};
  const ctx: Record<string, any> = {};

  const tokenFor = (userId: string, role: Role, tenant: string = tenantId) =>
    signToken({ id: userId, name: `User ${role}`, email: `${userId}@test.id`, tenantId: tenant, tenantSlug: 'x', role });
  const as = (userId: string, role: Role = roleOf[userId] as Role) => tokenFor(userId, role);

  async function api(method: string, route: string, opts: { token?: string; body?: unknown; form?: FormData } = {}) {
    const headers: Record<string, string> = {};
    if (opts.token) headers.Authorization = `Bearer ${opts.token}`;
    let body: BodyInit | undefined;
    if (opts.form) body = opts.form;
    else if (opts.body !== undefined) { headers['Content-Type'] = 'application/json'; body = JSON.stringify(opts.body); }
    const response = await fetch(`${base}${route}`, { method, headers, ...(body !== undefined ? { body } : {}) });
    const text = await response.text();
    let json: any = null;
    try { json = JSON.parse(text); } catch {}
    return { status: response.status, json, text, headers: response.headers };
  }

  const T = () => `/api/tenants/${tenantId}`;
  const cur = (p: string) => `${T()}/curriculum${p}`;
  const tch = (p: string) => `${T()}/teacher${p}`;
  const stu = (p: string) => `${T()}/student${p}`;

  beforeAll(async () => {
    storageDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lumeno-storage-'));
    strapi = await startFakeStrapi(STRAPI_TOKEN);
    process.env.DATABASE_URL = url!;
    process.env.STRAPI_URL = strapi.url;
    process.env.STRAPI_API_TOKEN = STRAPI_TOKEN;
    process.env.STORAGE_DIR = storageDir;

    const express = (await import('express')).default;
    const tenantRoutes = (await import('@/presentation/routes/tenantRoutes')).default;
    signToken = (await import('@/presentation/middleware/authMiddleware')).signAuthToken;
    s = await import('@/src/infrastructure/db/schema');
    const { db } = await import('@/src/infrastructure/db/index');
    const { eq } = await import('drizzle-orm');

    const app = express();
    app.use(express.json());
    app.use('/api/tenants', tenantRoutes);
    app.use((err: any, _req: any, res: any, _next: any) => {
      const status = err.name === 'ZodError' ? 400 : err.statusCode || 400;
      res.status(status).json({ success: false, message: err.message });
    });
    await new Promise<void>((resolve) => { server = app.listen(0, '127.0.0.1', () => resolve()); });
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

    const d = db!;
    await d.insert(s.tenants).values([
      { id: tenantId, name: `T ${tag}`, slug: `t-${tag}` },
      { id: otherTenantId, name: `O ${tag}`, slug: `o-${tag}` },
    ]);
    const mk = (uid: string, name: string, role: Role, tenant = tenantId) => ({ id: uid, tenantId: tenant, name, email: `${uid}@test.id`, passwordHash: 'x', role });
    roleOf[id.admin] = 'tenant_admin'; roleOf[id.curriculum] = 'curriculum'; roleOf[id.teacher] = 'teacher'; roleOf[id.teacher2] = 'teacher';
    roleOf[id.student] = 'student'; roleOf[id.student2] = 'student'; roleOf[id.otherTeacher] = 'teacher';
    await d.insert(s.users).values([
      mk(id.admin, 'Admin Tenant', 'tenant_admin'), mk(id.curriculum, 'Kurikulum', 'curriculum'), mk(id.teacher, 'Bu Guru', 'teacher'),
      mk(id.teacher2, 'Pak Guru Lain', 'teacher'), mk(id.student, 'Andi Murid', 'student'), mk(id.student2, 'Dewi Murid', 'student'),
      mk(id.otherTeacher, 'Guru Tenant Lain', 'teacher', otherTenantId),
    ]);

    const ensureFeature = async (code: string) => {
      const found = await d.select().from(s.features).where(eq(s.features.code, code)).limit(1);
      if (found[0]) return found[0].id;
      const featureId = randomUUID();
      await d.insert(s.features).values({ id: featureId, code, name: code, type: 'quantity' });
      return featureId;
    };
    const maxCourses = await ensureFeature('MAX_COURSES');
    const storage = await ensureFeature('STORAGE_LIMIT_GB');
    await d.insert(s.plans).values({ id: id.plan, name: `Plan ${tag}`, price: '1', billingCycle: 'monthly' });
    await d.insert(s.planFeatures).values([
      { planId: id.plan, featureId: maxCourses, value: '3' },
      { planId: id.plan, featureId: storage, value: '5' },
    ]);
    await d.insert(s.subscriptions).values({
      id: randomUUID(), tenantId, planId: id.plan, status: 'active', priceSnapshot: '1', billingCycleSnapshot: 'monthly',
      startDate: new Date(), endDate: new Date(Date.now() + 30 * 86400000),
    });
  });

  afterAll(async () => {
    await new Promise<void>((resolve) => server?.close(() => resolve()));
    await strapi?.close();
    if (storageDir) fs.rmSync(storageDir, { recursive: true, force: true });
    const { db } = await import('@/src/infrastructure/db/index');
    if (!db) return;
    const { eq, inArray } = await import('drizzle-orm');
    const enrollIds = [id.enroll, id.enroll2];
    await db.delete(s.reportCards).where(inArray(s.reportCards.enrollmentId, enrollIds));
    await db.delete(s.submissions).where(inArray(s.submissions.enrollmentId, enrollIds));
    await db.delete(s.studentProgress).where(inArray(s.studentProgress.enrollmentId, enrollIds));
    await db.delete(s.enrollments).where(eq(s.enrollments.tenantId, tenantId));
    await db.delete(s.classMentors).where(eq(s.classMentors.classId, id.class));
    await db.delete(s.classes).where(eq(s.classes.tenantId, tenantId));
    await db.delete(s.courses).where(eq(s.courses.tenantId, tenantId));
    await db.delete(s.subscriptions).where(eq(s.subscriptions.tenantId, tenantId));
    await db.delete(s.planFeatures).where(eq(s.planFeatures.planId, id.plan));
    await db.delete(s.plans).where(eq(s.plans.id, id.plan));
    await db.delete(s.users).where(inArray(s.users.tenantId, [tenantId, otherTenantId]));
    await db.delete(s.tenants).where(inArray(s.tenants.id, [tenantId, otherTenantId]));
  });

  describe('Curriculum: Course Builder', () => {
    it('membuat course sebagai draft; tercatat di Strapi dengan penanda server-managed (agar hook CMS tidak mendaftar ganda)', async () => {
      const res = await api('POST', cur('/courses'), { token: as(id.curriculum), body: { name: 'Matematika Dasar', description: 'Aljabar & geometri', learningType: 'sequential' } });
      expect(res.status).toBe(201);
      expect(res.json.data).toMatchObject({ name: 'Matematika Dasar', status: 'draft', learningType: 'sequential', totalLessons: 0 });
      ctx.courseId = res.json.data.id;

      const created = [...strapi.courses.values()][0]!;
      expect(created).toMatchObject({ name: 'Matematika Dasar', tenantId, description: 'Aljabar & geometri' });
      const post = strapi.requests.find((r) => r.method === 'POST' && r.path === '/api/courses')!;
      expect(post.headers['x-lumeno-managed']).toBe('server');
      expect(post.headers.authorization).toBe(`Bearer ${STRAPI_TOKEN}`);
    });

    it('menolak role yang tidak berhak menulis konten (student, teacher) dan input tidak valid', async () => {
      const body = { name: 'Tidak boleh' };
      expect((await api('POST', cur('/courses'), { token: as(id.student), body })).status).toBe(403);
      expect((await api('POST', cur('/courses'), { token: as(id.teacher), body })).status).toBe(403);
      expect((await api('POST', cur('/courses'), { body })).status).toBe(401);
      expect((await api('POST', cur('/courses'), { token: as(id.curriculum), body: { name: 'a' } })).status).toBe(400);
      expect((await api('POST', cur('/courses'), { token: as(id.curriculum), body: { name: 'Sah', thumbnailUrl: 'javascript:alert(1)' } })).status).toBe(400);
    });

    it('membangun silabus: bab, lesson text/quiz/assignment; konten rich text disanitasi', async () => {
      const mod = await api('POST', cur(`/courses/${ctx.courseId}/modules`), { token: as(id.curriculum), body: { title: 'Bab 1: Persamaan' } });
      expect(mod.status).toBe(201);
      ctx.mod1 = mod.json.data.id;

      const text = await api('POST', cur(`/courses/${ctx.courseId}/modules/${ctx.mod1}/lessons`), {
        token: as(id.curriculum),
        body: { title: 'Pengantar', lessonType: 'text', content: '<p>Halo</p><script>alert(1)</script><a href="javascript:evil()">klik</a><img src="x" onerror="evil()">' },
      });
      expect(text.status).toBe(201);
      ctx.lText = text.json.data.id;
      const stored = strapi.lessons.get(ctx.lText)!;
      expect(String(stored.content)).toContain('<p>Halo</p>');
      expect(String(stored.content)).not.toMatch(/script|javascript:|onerror/i);

      const quiz = await api('POST', cur(`/courses/${ctx.courseId}/modules/${ctx.mod1}/lessons`), {
        token: as(id.curriculum),
        body: {
          title: 'Kuis Persamaan', lessonType: 'quiz',
          quiz: { passingScore: 70, questions: [
            { text: '2 + 2 = ?', options: [{ text: '3', correct: false }, { text: '4', correct: true }] },
            { text: 'Bilangan prima?', options: [{ text: '2', correct: true }, { text: '3', correct: true }, { text: '4', correct: false }] },
          ] },
        },
      });
      expect(quiz.status).toBe(201);
      ctx.lQuiz = quiz.json.data.id;

      const task = await api('POST', cur(`/courses/${ctx.courseId}/modules/${ctx.mod1}/lessons`), {
        token: as(id.curriculum), body: { title: 'Tugas Proyek', lessonType: 'assignment', assignment: { maxScore: 50, submissionTypes: ['text', 'url', 'file'] } },
      });
      expect(task.status).toBe(201);
      ctx.lTask = task.json.data.id;
      expect(task.json.data.order).toBe(2);
    });

    it('menolak kuis tidak valid (tanpa jawaban benar / kurang dari 2 pilihan) dan URL video non-http', async () => {
      const post = (body: unknown) => api('POST', cur(`/courses/${ctx.courseId}/modules/${ctx.mod1}/lessons`), { token: as(id.curriculum), body });
      expect((await post({ title: 'K', lessonType: 'quiz', quiz: { questions: [{ text: 'Q', options: [{ text: 'a', correct: false }, { text: 'b', correct: false }] }] } })).status).toBe(400);
      expect((await post({ title: 'K', lessonType: 'quiz', quiz: { questions: [{ text: 'Q', options: [{ text: 'a', correct: true }] }] } })).status).toBe(400);
      expect((await post({ title: 'V', lessonType: 'video', videoUrl: 'ftp://x/y' })).status).toBe(400);
    });

    it('drag-and-drop: memindah lesson ke bab baru dan mengurutkan ulang; layout yang tidak lengkap ditolak', async () => {
      const mod2 = await api('POST', cur(`/courses/${ctx.courseId}/modules`), { token: as(id.curriculum), body: { title: 'Bab 2: Penutup' } });
      ctx.mod2 = mod2.json.data.id;
      const last = await api('POST', cur(`/courses/${ctx.courseId}/modules/${ctx.mod2}/lessons`), { token: as(id.curriculum), body: { title: 'Ringkasan', lessonType: 'text' } });
      ctx.lLast = last.json.data.id;

      const bad = await api('PUT', cur(`/courses/${ctx.courseId}/syllabus/order`), {
        token: as(id.curriculum), body: { modules: [{ moduleId: ctx.mod1, lessonIds: [ctx.lText] }, { moduleId: ctx.mod2, lessonIds: [ctx.lLast] }] },
      });
      expect(bad.status).toBe(400);
      expect(bad.json.message).toMatch(/terlewat/);

      const swap = await api('PUT', cur(`/courses/${ctx.courseId}/syllabus/order`), {
        token: as(id.curriculum),
        body: { modules: [{ moduleId: ctx.mod2, lessonIds: [ctx.lLast] }, { moduleId: ctx.mod1, lessonIds: [ctx.lText, ctx.lQuiz, ctx.lTask] }] },
      });
      expect(swap.status).toBe(200);
      expect(swap.json.data.syllabus.modules.map((m: any) => m.title)).toEqual(['Bab 2: Penutup', 'Bab 1: Persamaan']);

      const back = await api('PUT', cur(`/courses/${ctx.courseId}/syllabus/order`), {
        token: as(id.curriculum),
        body: { modules: [{ moduleId: ctx.mod1, lessonIds: [ctx.lText, ctx.lQuiz, ctx.lTask] }, { moduleId: ctx.mod2, lessonIds: [ctx.lLast] }] },
      });
      expect(back.json.data.syllabus.modules.map((m: any) => m.lessons.map((l: any) => l.title))).toEqual([
        ['Pengantar', 'Kuis Persamaan', 'Tugas Proyek'], ['Ringkasan'],
      ]);
      expect(back.json.data.syllabus.totalLessons).toBe(4);
    });

    it('editor lesson memuat kunci jawaban; total lesson di Course Library ikut tersinkron', async () => {
      const lesson = await api('GET', cur(`/courses/${ctx.courseId}/lessons/${ctx.lQuiz}`), { token: as(id.curriculum) });
      expect(lesson.status).toBe(200);
      expect(lesson.json.data.quiz.questions[0].options.some((o: any) => o.correct)).toBe(true);

      const detail = await api('GET', cur(`/courses/${ctx.courseId}`), { token: as(id.curriculum) });
      expect(detail.json.data.course.totalLessons).toBe(4);
      expect(detail.json.data.syllabus.totalLessons).toBe(4);
    });

    it('Grading Rules: total bobot wajib 100%, lesson harus kuis/tugas, lalu preset aktif tersimpan', async () => {
      const put = (body: unknown) => api('PUT', cur(`/courses/${ctx.courseId}/grading-rules`), { token: as(id.curriculum), body });
      const not100 = await put({ preset: 'milestone', rules: { items: [{ lessonId: ctx.lQuiz, weight: 40 }, { lessonId: ctx.lTask, weight: 50 }] } });
      expect(not100.status).toBe(400);
      expect(not100.json.message).toMatch(/100%/);

      const notAssessment = await put({ preset: 'milestone', rules: { items: [{ lessonId: ctx.lText, weight: 100 }] } });
      expect(notAssessment.status).toBe(400);

      const ok = await put({ preset: 'milestone', rules: { items: [{ lessonId: ctx.lQuiz, weight: 40 }, { lessonId: ctx.lTask, weight: 60 }] } });
      expect(ok.status).toBe(200);
      expect(ok.json.data.activePreset).toBe('milestone');

      const read = await api('GET', cur(`/courses/${ctx.courseId}/grading-rules`), { token: as(id.curriculum) });
      expect(read.json.data.assessableLessons.map((l: any) => l.title)).toEqual(['Kuis Persamaan', 'Tugas Proyek']);
      expect(read.json.data.weightTotals.milestone).toBe(100);
    });

    it('lesson yang dipakai aturan penilaian tidak bisa dihapus', async () => {
      const res = await api('DELETE', cur(`/courses/${ctx.courseId}/lessons/${ctx.lQuiz}`), { token: as(id.curriculum) });
      expect(res.status).toBe(409);
      expect(res.json.message).toMatch(/aturan penilaian/);
    });

    it('kuota MAX_COURSES ditegakkan (plan uji = 3 course)', async () => {
      for (const name of ['Course Dua', 'Course Tiga']) {
        expect((await api('POST', cur('/courses'), { token: as(id.curriculum), body: { name } })).status).toBe(201);
      }
      const over = await api('POST', cur('/courses'), { token: as(id.curriculum), body: { name: 'Course Empat' } });
      expect(over.status).toBe(403);
      expect(over.json.message).toMatch(/MAX_COURSES/);
    });

    it('Strapi mati saat membuat course -> 503 dan tidak ada baris yatim di database', async () => {
      strapi.failNext(500);
      const before = (await api('GET', cur('/courses'), { token: as(id.admin) })).json.data.pagination.totalItems;
      const { db } = await import('@/src/infrastructure/db/index');
      const { eq, and } = await import('drizzle-orm');
      await db!.delete(s.courses).where(and(eq(s.courses.tenantId, tenantId), eq(s.courses.name, 'Course Tiga')));
      const res = await api('POST', cur('/courses'), { token: as(id.curriculum), body: { name: 'Gagal di CMS' } });
      expect(res.status).toBe(503);
      const after = (await api('GET', cur('/courses'), { token: as(id.admin) })).json.data.pagination.totalItems;
      expect(after).toBe(before - 1);
    });
  });

  describe('Publikasi course dan akses murid', () => {
    it('menyiapkan kelas + enrollment (murid di kelas yang diampu Bu Guru, murid lain di kelas yang sama)', async () => {
      const { db } = await import('@/src/infrastructure/db/index');
      await db!.insert(s.classes).values({ id: id.class, tenantId, courseId: ctx.courseId!, name: 'Kelas Pagi', teacherId: id.teacher, status: 'active' });
      await db!.insert(s.enrollments).values([
        { id: id.enroll, tenantId, studentId: id.student, courseId: ctx.courseId!, classId: id.class, status: 'active' },
        { id: id.enroll2, tenantId, studentId: id.student2, courseId: ctx.courseId!, classId: id.class, status: 'active' },
      ]);
    });

    it('selama masih draft, murid tidak bisa membuka materi', async () => {
      const room = await api('GET', stu(`/enrollments/${id.enroll}/room`), { token: as(id.student) });
      expect(room.status).toBe(403);
      expect(room.json.message).toMatch(/belum dipublikasikan/);
      const overview = await api('GET', stu('/overview'), { token: as(id.student) });
      expect(overview.json.data.enrollments).toHaveLength(0);
    });

    it('course tanpa lesson tidak bisa dipublikasikan', async () => {
      const empty = (await api('GET', cur('/courses'), { token: as(id.curriculum) })).json.data.items.find((c: any) => c.name === 'Course Dua');
      const res = await api('PATCH', cur(`/courses/${empty.id}/status`), { token: as(id.curriculum), body: { status: 'published' } });
      expect(res.status).toBe(409);
      expect(res.json.message).toMatch(/belum punya lesson/);
    });

    it('teacher melihat Course Library hanya untuk course yang diampu (read-only)', async () => {
      const lib = await api('GET', cur('/courses'), { token: as(id.teacher) });
      expect(lib.status).toBe(200);
      expect(lib.json.data.items.map((c: any) => c.name)).toEqual(['Matematika Dasar']);
      const other = await api('GET', cur('/courses'), { token: as(id.teacher2) });
      expect(other.json.data.items).toEqual([]);
      expect((await api('GET', cur(`/courses/${ctx.courseId}`), { token: as(id.teacher2) })).status).toBe(403);
      expect((await api('PATCH', cur(`/courses/${ctx.courseId}`), { token: as(id.teacher), body: { name: 'Ubah' } })).status).toBe(403);
    });

    it('mempublikasikan course', async () => {
      const res = await api('PATCH', cur(`/courses/${ctx.courseId}/status`), { token: as(id.curriculum), body: { status: 'published' } });
      expect(res.status).toBe(200);
      expect(res.json.data.status).toBe('published');
    });

    it('Usage Monitor menampilkan kelas pengguna course dan jumlah murid aktif', async () => {
      const res = await api('GET', cur(`/courses/${ctx.courseId}/usage`), { token: as(id.curriculum) });
      expect(res.json.data.classes).toHaveLength(1);
      expect(res.json.data.classes[0]).toMatchObject({ className: 'Kelas Pagi', activeStudents: 2, hasGradingOverride: false });
      expect(res.json.data.totals).toMatchObject({ classes: 1, activeStudents: 2, overrides: 0 });
    });
  });

  describe('Student: Learning Room & Assessment', () => {
    it('Overview murid: tombol "lanjutkan belajar" menunjuk lesson pertama dan progres 0%', async () => {
      const res = await api('GET', stu('/overview'), { token: as(id.student) });
      expect(res.status).toBe(200);
      expect(res.json.data.resume).toMatchObject({ courseName: 'Matematika Dasar', resumeLesson: { title: 'Pengantar' } });
      expect(res.json.data.enrollments[0].progress).toMatchObject({ completedLessons: 0, totalLessons: 4, percent: 0 });
    });

    it('course sequential: lesson berikutnya terkunci dan konten tidak bisa dibuka sebelum waktunya', async () => {
      const room = await api('GET', stu(`/enrollments/${id.enroll}/room`), { token: as(id.student) });
      const states = room.json.data.modules.flatMap((m: any) => m.lessons).map((l: any) => [l.title, l.state]);
      expect(states).toEqual([['Pengantar', 'available'], ['Kuis Persamaan', 'locked'], ['Tugas Proyek', 'locked'], ['Ringkasan', 'locked']]);

      const locked = await api('GET', stu(`/enrollments/${id.enroll}/lessons/${ctx.lQuiz}`), { token: as(id.student) });
      expect(locked.status).toBe(403);
      const sneaky = await api('POST', stu(`/enrollments/${id.enroll}/lessons/${ctx.lQuiz}/quiz`), { token: as(id.student), body: { answers: [] } });
      expect(sneaky.status).toBe(403);
    });

    it('membuka lesson text menampilkan konten yang sudah disanitasi, lalu menandainya selesai', async () => {
      const open = await api('GET', stu(`/enrollments/${id.enroll}/lessons/${ctx.lText}`), { token: as(id.student) });
      expect(open.status).toBe(200);
      expect(open.json.data).toMatchObject({ title: 'Pengantar', nextLessonId: ctx.lQuiz, previousLessonId: null, state: 'in_progress' });
      expect(open.json.data.content).not.toMatch(/script/i);

      const done = await api('POST', stu(`/enrollments/${id.enroll}/lessons/${ctx.lText}/complete`), { token: as(id.student) });
      expect(done.status).toBe(200);
      expect(done.json.data).toMatchObject({ nextLessonId: ctx.lQuiz, courseCompleted: false });
      expect(done.json.data.progress.completedLessons).toBe(1);
    });

    it('kuis dan tugas tidak bisa "ditandai selesai" begitu saja', async () => {
      const res = await api('POST', stu(`/enrollments/${id.enroll}/lessons/${ctx.lQuiz}/complete`), { token: as(id.student) });
      expect(res.status).toBe(409);
    });

    it('lesson kuis tidak membocorkan kunci jawaban ke murid', async () => {
      const res = await api('GET', stu(`/enrollments/${id.enroll}/lessons/${ctx.lQuiz}`), { token: as(id.student) });
      expect(res.status).toBe(200);
      expect(JSON.stringify(res.json.data.quiz)).not.toMatch(/"correct"/);
      expect(res.json.data.quiz.questions[1].multipleAnswers).toBe(true);
      ctx.q1 = res.json.data.quiz.questions[0].id;
      ctx.q1Options = res.json.data.quiz.questions[0].options.map((o: any) => o.id);
      ctx.q2 = res.json.data.quiz.questions[1].id;
      ctx.q2Options = res.json.data.quiz.questions[1].options.map((o: any) => o.id);
    });

    it('kuis gagal (di bawah batas lulus) dinilai otomatis, belum membuka lesson berikutnya; tidak ada nilai yang bocor dari pilihan salah', async () => {
      const res = await api('POST', stu(`/enrollments/${id.enroll}/lessons/${ctx.lQuiz}/quiz`), {
        token: as(id.student), body: { answers: [{ questionId: ctx.q1, optionIds: [ctx.q1Options[1]] }, { questionId: ctx.q2, optionIds: [ctx.q2Options[2]] }] },
      });
      expect(res.status).toBe(201);
      expect(res.json.data).toMatchObject({ attempt: 1, score: 50, passed: false, correctCount: 1, nextLessonId: null });
      const locked = await api('GET', stu(`/enrollments/${id.enroll}/lessons/${ctx.lTask}`), { token: as(id.student) });
      expect(locked.status).toBe(403);
    });

    it('teacher melihat murid ini di daftar "perlu perhatian" karena gagal kuis', async () => {
      const res = await api('GET', tch('/overview'), { token: as(id.teacher) });
      expect(res.status).toBe(200);
      expect(res.json.data.metrics.activeStudents).toBe(2);
      const item = res.json.data.attentionNeeded.items.find((i: any) => i.studentName === 'Andi Murid');
      expect(item.reasons).toContain('failed_quiz');
    });

    it('jawaban ngawur ditolak (soal/pilihan tidak ada, dobel jawab)', async () => {
      const post = (answers: unknown) => api('POST', stu(`/enrollments/${id.enroll}/lessons/${ctx.lQuiz}/quiz`), { token: as(id.student), body: { answers } });
      expect((await post([{ questionId: 'tidak-ada', optionIds: [] }])).status).toBe(400);
      expect((await post([{ questionId: ctx.q1, optionIds: ['zzz'] }])).status).toBe(400);
      expect((await post([{ questionId: ctx.q1, optionIds: [] }, { questionId: ctx.q1, optionIds: [] }])).status).toBe(400);
    });

    it('percobaan ulang lulus -> lesson selesai dan Tugas Proyek terbuka; jawaban benar kini terungkap', async () => {
      const res = await api('POST', stu(`/enrollments/${id.enroll}/lessons/${ctx.lQuiz}/quiz`), {
        token: as(id.student), body: { answers: [{ questionId: ctx.q1, optionIds: [ctx.q1Options[1]] }, { questionId: ctx.q2, optionIds: [ctx.q2Options[0], ctx.q2Options[1]] }] },
      });
      expect(res.json.data).toMatchObject({ attempt: 2, score: 100, passed: true, nextLessonId: ctx.lTask });
      expect(res.json.data.results[0]).toMatchObject({ correct: true, correctOptionIds: [ctx.q1Options[1]] });
    });

    it('tugas: murid mengirim teks lalu mengubahnya selama belum dinilai (status menunggu penilaian)', async () => {
      const first = await api('PUT', stu(`/enrollments/${id.enroll}/lessons/${ctx.lTask}/submission`), { token: as(id.student), body: { text: 'Draft awal' } });
      expect(first.status).toBe(200);
      expect(first.json.data).toMatchObject({ status: 'submitted', awaitingGrading: true, attempt: 1 });
      ctx.submissionId = first.json.data.id;

      const edited = await api('PUT', stu(`/enrollments/${id.enroll}/lessons/${ctx.lTask}/submission`), { token: as(id.student), body: { text: 'Jawaban final', url: 'https://example.com/proyek' } });
      expect(edited.json.data).toMatchObject({ id: ctx.submissionId, textContent: 'Jawaban final', url: 'https://example.com/proyek' });
    });

    it('validasi tugas: kosong, URL berbahaya, jenis pengumpulan tidak diizinkan, atau file milik orang lain ditolak', async () => {
      const put = (body: unknown, enrollment = id.enroll) => api('PUT', stu(`/enrollments/${enrollment}/lessons/${ctx.lTask}/submission`), { token: as(id.student), body });
      expect((await put({})).status).toBe(400);
      expect((await put({ url: 'javascript:alert(1)' })).status).toBe(400);
      expect((await put({ fileKey: `${id.student2}/${randomUUID()}.pdf` })).status).toBe(400);
    });

    it('antrean Grading Center: teacher pengampu melihat tugas; teacher lain tidak', async () => {
      const mine = await api('GET', tch('/submissions'), { token: as(id.teacher) });
      expect(mine.json.data.items).toHaveLength(1);
      expect(mine.json.data.items[0]).toMatchObject({ studentName: 'Andi Murid', lessonTitle: 'Tugas Proyek', status: 'submitted' });
      expect(mine.json.data.pagination.totalItems).toBe(1);

      const stranger = await api('GET', tch('/submissions'), { token: as(id.teacher2) });
      expect(stranger.json.data.items).toEqual([]);
      expect((await api('GET', tch(`/submissions/${ctx.submissionId}`), { token: as(id.teacher2) })).status).toBe(403);
      expect((await api('PUT', tch(`/submissions/${ctx.submissionId}/grade`), { token: as(id.teacher2), body: { score: 10 } })).status).toBe(403);
    });

    it('split-screen: detail memuat jawaban murid, batas nilai, dan tugas berikutnya (kosong karena hanya satu)', async () => {
      const res = await api('GET', tch(`/submissions/${ctx.submissionId}`), { token: as(id.teacher) });
      expect(res.status).toBe(200);
      expect(res.json.data).toMatchObject({ student: { name: 'Andi Murid' }, lesson: { title: 'Tugas Proyek', maxScore: 50 }, nextSubmissionId: null });
      expect(res.json.data.submission.textContent).toBe('Jawaban final');
    });

    it('memberi nilai: validasi rentang, feedback disanitasi, progres lesson selesai, murid melihat hasilnya', async () => {
      const grade = (body: unknown) => api('PUT', tch(`/submissions/${ctx.submissionId}/grade`), { token: as(id.teacher), body });
      expect((await grade({ score: 51 })).status).toBe(400);
      expect((await grade({ score: -1 })).status).toBe(400);
      expect((await grade({ score: 'bagus' })).status).toBe(400);

      const ok = await grade({ score: 45, feedback: '<p>Kerja bagus!</p><script>steal()</script><b onclick="x()">tebal</b>' });
      expect(ok.status).toBe(200);
      expect(ok.json.data.submission).toMatchObject({ status: 'graded', score: 45, maxScore: 50, awaitingGrading: false });
      expect(ok.json.data.submission.feedback).toContain('<p>Kerja bagus!</p>');
      expect(ok.json.data.submission.feedback).not.toMatch(/script|onclick/i);

      const mine = await api('GET', tch('/submissions'), { token: as(id.teacher) });
      expect(mine.json.data.items).toHaveLength(0);

      const view = await api('GET', stu(`/enrollments/${id.enroll}/lessons/${ctx.lTask}`), { token: as(id.student) });
      expect(view.json.data.submission).toMatchObject({ status: 'graded', score: 45 });
      const edit = await api('PUT', stu(`/enrollments/${id.enroll}/lessons/${ctx.lTask}/submission`), { token: as(id.student), body: { text: 'ubah lagi' } });
      expect(edit.status).toBe(409);

      const overview = await api('GET', stu('/overview'), { token: as(id.student) });
      expect(overview.json.data.recentFeedback[0]).toMatchObject({ lessonTitle: 'Tugas Proyek', score: 45 });
    });

    it('murid menyelesaikan lesson terakhir; progres 100% dan kursus tuntas', async () => {
      const done = await api('POST', stu(`/enrollments/${id.enroll}/lessons/${ctx.lLast}/complete`), { token: as(id.student) });
      expect(done.status).toBe(200);
      expect(done.json.data).toMatchObject({ courseCompleted: true, nextLessonId: null });
      expect(done.json.data.progress.percent).toBe(100);
    });

    it('pusat nilai merangkum kuis dan tugas', async () => {
      const res = await api('GET', stu(`/enrollments/${id.enroll}/grades`), { token: as(id.student) });
      expect(res.json.data.items.map((i: any) => [i.title, i.status, i.bestPercent])).toEqual([
        ['Kuis Persamaan', 'graded', 100], ['Tugas Proyek', 'graded', 90],
      ]);
    });
  });

  describe('Teacher: Report Builder', () => {
    it('murid tanpa tugas dinilai tidak bisa diterbitkan rapornya (daftar yang kurang disebutkan)', async () => {
      const res = await api('POST', tch(`/enrollments/${id.enroll2}/report/publish`), { token: as(id.teacher), body: {} });
      expect(res.status).toBe(409);
      expect(res.json.message).toMatch(/Kuis Persamaan.*belum dinilai/);
    });

    it('pratinjau memakai gaya penilaian course (milestone) dan menghitung nilai berbobot', async () => {
      const res = await api('GET', tch(`/enrollments/${id.enroll}/report`), { token: as(id.teacher) });
      expect(res.status).toBe(200);
      expect(res.json.data).toMatchObject({ gradingStyle: 'milestone', status: 'not_started' });
      expect(res.json.data.draft.ready).toBe(true);
      expect(res.json.data.draft.finalScore).toBe(94);
      expect(res.json.data.draft.metadata.components.map((c: any) => [c.title, c.weight, c.weighted])).toEqual([['Kuis Persamaan', 40, 40], ['Tugas Proyek', 60, 54]]);
    });

    it('menyimpan draft dengan catatan mentor (disanitasi), murid belum bisa melihatnya', async () => {
      const save = await api('PUT', tch(`/enrollments/${id.enroll}/report`), { token: as(id.teacher), body: { mentorNotes: '<p>Perkembangan sangat baik</p><script>x()</script>' } });
      expect(save.status).toBe(200);
      expect(save.json.data.report).toMatchObject({ status: 'draft', finalScore: 94 });
      expect(save.json.data.report.mentorNotes).not.toMatch(/script/);

      expect((await api('GET', stu(`/enrollments/${id.enroll}/report`), { token: as(id.student) })).status).toBe(404);
      expect((await api('GET', stu('/reports'), { token: as(id.student) })).json.data).toEqual([]);
    });

    it('menerbitkan rapor: berisi snapshot lengkap (murid, kelas, nama pengajar), tidak bisa diubah setelahnya', async () => {
      const pub = await api('POST', tch(`/enrollments/${id.enroll}/report/publish`), { token: as(id.teacher), body: {} });
      expect(pub.status).toBe(200);
      expect(pub.json.data.report).toMatchObject({ status: 'published', finalScore: 94 });
      expect(pub.json.data.report.metadata).toMatchObject({ student: { name: 'Andi Murid' }, class: { name: 'Kelas Pagi' }, teacher: { name: 'User teacher' }, style: 'milestone' });

      expect((await api('PUT', tch(`/enrollments/${id.enroll}/report`), { token: as(id.teacher), body: { mentorNotes: 'ubah' } })).status).toBe(409);
      expect((await api('POST', tch(`/enrollments/${id.enroll}/report/publish`), { token: as(id.teacher), body: {} })).status).toBe(409);
    });

    it('murid membaca rapornya; murid lain dan teacher non-pengampu tidak bisa', async () => {
      const mine = await api('GET', stu(`/enrollments/${id.enroll}/report`), { token: as(id.student) });
      expect(mine.status).toBe(200);
      expect(mine.json.data.finalScore).toBe(94);
      const list = await api('GET', stu('/reports'), { token: as(id.student) });
      expect(list.json.data).toHaveLength(1);
      expect(list.json.data[0]).toMatchObject({ courseName: 'Matematika Dasar', className: 'Kelas Pagi' });

      expect((await api('GET', stu(`/enrollments/${id.enroll}/report`), { token: as(id.student2) })).status).toBe(404);
      expect((await api('GET', stu(`/enrollments/${id.enroll}/report`), { token: as(id.teacher2) })).status).toBe(403);
      expect((await api('GET', stu(`/enrollments/${id.enroll}/report`), { token: as(id.teacher) })).status).toBe(200);
      expect((await api('GET', stu(`/enrollments/${id.enroll}/report`), { token: as(id.admin) })).status).toBe(200);
    });

    it('override gaya penilaian di level kelas mengubah isi rapor (competency dari matriks skill)', async () => {
      const rules = await api('PUT', cur(`/courses/${ctx.courseId}/grading-rules`), {
        token: as(id.curriculum),
        body: { preset: 'competency', rules: { skills: [{ code: 'logika', name: 'Logika' }, { code: 'komunikasi', name: 'Komunikasi' }], lessonSkills: [{ lessonId: ctx.lQuiz, skillCodes: ['logika'] }, { lessonId: ctx.lTask, skillCodes: ['komunikasi'] }] } },
      });
      expect(rules.status).toBe(200);
      expect(rules.json.data.rules.milestone.items).toHaveLength(2);

      const setOverride = (style: string | null, token = as(id.admin)) => api('PUT', `${T()}/classes/${id.class}/grading-style`, { token, body: { gradingStyle: style } });
      expect((await setOverride('portfolio')).status).toBe(409);               
      expect((await setOverride('milestone', as(id.teacher))).status).toBe(403); 
      expect((await setOverride('milestone')).status).toBe(200);

      const usage = await api('GET', cur(`/courses/${ctx.courseId}/usage`), { token: as(id.curriculum) });
      expect(usage.json.data.classes[0]).toMatchObject({ hasGradingOverride: true, gradingStyle: 'milestone' });
      expect(usage.json.data.totals.overrides).toBe(1);

      const viaOverride = await api('GET', tch(`/enrollments/${id.enroll}/report`), { token: as(id.teacher) });
      expect(viaOverride.json.data).toMatchObject({ gradingStyle: 'milestone', status: 'published' });

      expect((await setOverride(null)).status).toBe(200);
      const preview = await api('GET', tch(`/enrollments/${id.enroll2}/report`), { token: as(id.teacher) });
      expect(preview.json.data.gradingStyle).toBe('competency');
      expect(preview.json.data.draft.ready).toBe(false);

      const bad = await api('PUT', tch(`/enrollments/${id.enroll2}/report`), { token: as(id.teacher), body: { skillOverrides: { tidak_ada: 50 } } });
      expect(bad.status).toBe(400);
      const out = await api('PUT', tch(`/enrollments/${id.enroll2}/report`), { token: as(id.teacher), body: { skillOverrides: { logika: 80, komunikasi: 70 } } });
      expect(out.json.data).toMatchObject({ ready: true });
      expect(out.json.data.report.finalScore).toBe(75);
      const published = await api('POST', tch(`/enrollments/${id.enroll2}/report/publish`), { token: as(id.teacher), body: {} });
      expect(published.json.data.report.metadata.skills.map((x: any) => [x.code, x.score, x.source])).toEqual([['logika', 80, 'mentor'], ['komunikasi', 70, 'mentor']]);
    });
  });

  describe('Teacher: My Classes & Roster', () => {
    it('kartu kelas dan roster menampilkan progres tiap murid', async () => {
      const list = await api('GET', tch('/classes'), { token: as(id.teacher) });
      expect(list.json.data).toHaveLength(1);
      expect(list.json.data[0]).toMatchObject({ name: 'Kelas Pagi', activeStudents: 2, courseName: 'Matematika Dasar' });

      const detail = await api('GET', tch(`/classes/${list.json.data[0].id}`), { token: as(id.teacher) });
      const roster = Object.fromEntries(detail.json.data.roster.map((r: any) => [r.studentName, r.progress.percent]));
      expect(roster).toEqual({ 'Andi Murid': 100, 'Dewi Murid': 0 });

      expect((await api('GET', tch('/classes'), { token: as(id.teacher2) })).json.data).toEqual([]);
      expect((await api('GET', tch(`/classes/${id.class}`), { token: as(id.teacher2) })).status).toBe(404);
    });

    it('slide-over murid memuat status tiap lesson', async () => {
      const res = await api('GET', tch(`/enrollments/${id.enroll}/lessons-unused`), { token: as(id.teacher) });
      expect(res.status).toBe(404);
      const detail = await api('GET', tch(`/enrollments/${id.enroll}`), { token: as(id.teacher) });
      expect(detail.status).toBe(200);
      expect(detail.json.data.student.name).toBe('Andi Murid');
      expect(detail.json.data.lessons.find((l: any) => l.title === 'Tugas Proyek').submission).toMatchObject({ status: 'graded', bestPercent: 90 });
    });

    it('kirim pesan: hanya ke murid yang diampu', async () => {
      const ok = await api('POST', tch(`/students/${id.student}/message`), { token: as(id.teacher), body: { message: 'Ayo semangat <b>belajar</b>!' } });
      expect(ok.status).toBe(202);
      expect((await api('POST', tch(`/students/${id.student}/message`), { token: as(id.teacher2), body: { message: 'halo' } })).status).toBe(404);
      expect((await api('POST', tch(`/students/${id.student}/message`), { token: as(id.teacher), body: { message: '   ' } })).status).toBe(400);
    });
  });

  describe('Batas akses', () => {
    it('student lain tidak bisa membuka enrollment orang lain (dianggap tidak ada)', async () => {
      expect((await api('GET', stu(`/enrollments/${id.enroll}/room`), { token: as(id.student2) })).status).toBe(404);
      expect((await api('GET', stu(`/enrollments/${id.enroll}/lessons/${ctx.lText}`), { token: as(id.student2) })).status).toBe(404);
      expect((await api('POST', stu(`/enrollments/${id.enroll}/lessons/${ctx.lLast}/complete`), { token: as(id.student2) })).status).toBe(404);
    });

    it('teacher dan admin hanya read-only pada aksi murid', async () => {
      const room = await api('GET', stu(`/enrollments/${id.enroll}/room`), { token: as(id.teacher) });
      expect(room.status).toBe(200);
      expect((await api('POST', stu(`/enrollments/${id.enroll}/lessons/${ctx.lLast}/complete`), { token: as(id.teacher) })).status).toBe(403);
      expect((await api('POST', stu(`/enrollments/${id.enroll}/lessons/${ctx.lLast}/complete`), { token: as(id.admin) })).status).toBe(403);
    });

    it('curriculum tidak punya akses ke data belajar murid maupun penilaian', async () => {
      expect((await api('GET', stu(`/enrollments/${id.enroll}/room`), { token: as(id.curriculum) })).status).toBe(403);
      expect((await api('GET', tch('/overview'), { token: as(id.curriculum) })).status).toBe(403);
    });

    it('token tenant lain ditolak di semua modul', async () => {
      const foreign = tokenFor(id.otherTeacher, 'teacher', otherTenantId);
      expect((await api('GET', tch('/overview'), { token: foreign })).status).toBe(403);
      expect((await api('GET', cur('/courses'), { token: foreign })).status).toBe(403);
      expect((await api('GET', stu(`/enrollments/${id.enroll}/room`), { token: foreign })).status).toBe(403);
    });

    it('enrollment dari tenant lain tidak bisa dijangkau lewat URL tenant sendiri', async () => {
      const res = await api('GET', stu(`/enrollments/${randomUUID()}/room`), { token: as(id.student) });
      expect(res.status).toBe(404);
    });
  });

  describe('Upload & unduh file', () => {
    const pdf = () => new Blob([Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\n%%EOF')], { type: 'application/pdf' });
    const formWith = (blob: Blob, name: string) => { const f = new FormData(); f.append('file', blob, name); return f; };

    it('materi: curriculum upload PDF, dilampirkan ke lesson, murid mengunduh dengan nama file yang rapi', async () => {
      const up = await api('POST', `${T()}/uploads/materials`, { token: as(id.curriculum), form: formWith(pdf(), 'Modul Aljabar.pdf') });
      expect(up.status).toBe(201);
      expect(up.json.data).toMatchObject({ fileName: 'Modul Aljabar.pdf', mimeType: 'application/pdf' });
      ctx.materialKey = up.json.data.fileKey;

      const file = await api('POST', cur(`/courses/${ctx.courseId}/modules/${ctx.mod2}/lessons`), {
        token: as(id.curriculum), body: { title: 'Bahan Bacaan', lessonType: 'file', fileKey: ctx.materialKey, fileName: 'Modul Aljabar.pdf' },
      });
      expect(file.status).toBe(201);

      const down = await api('GET', `${T()}/files/materials/${ctx.materialKey}?name=Modul%20Aljabar.pdf`, { token: as(id.student) });
      expect(down.status).toBe(200);
      expect(down.text.startsWith('%PDF-1.4')).toBe(true);
      expect(down.headers.get('content-disposition')).toMatch(/attachment; filename="Modul Aljabar.pdf"/);
      expect((await api('GET', `${T()}/files/materials/${ctx.materialKey}`)).status).toBe(401);
    });

    it('menolak file yang MIME-nya dipalsukan (isi PNG, diklaim PDF), tipe terlarang, dan lesson dengan fileKey asal-asalan', async () => {
      const fakePdf = new Blob([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0])], { type: 'application/pdf' });
      const spoofed = await api('POST', `${T()}/uploads/materials`, { token: as(id.curriculum), form: formWith(fakePdf, 'x.pdf') });
      expect(spoofed.status).toBe(400);
      expect(spoofed.json.message).toMatch(/tidak sesuai/);

      const exe = new Blob([Buffer.from('MZ....')], { type: 'application/x-msdownload' });
      expect((await api('POST', `${T()}/uploads/materials`, { token: as(id.curriculum), form: formWith(exe, 'virus.exe') })).status).toBe(400);

      const bad = await api('POST', cur(`/courses/${ctx.courseId}/modules/${ctx.mod2}/lessons`), { token: as(id.curriculum), body: { title: 'X', lessonType: 'file', fileKey: '../../etc/passwd' } });
      expect(bad.status).toBe(400);
    });

    it('student tidak boleh mengupload materi; murid tidak boleh upload sebagai peran lain', async () => {
      expect((await api('POST', `${T()}/uploads/materials`, { token: as(id.student), form: formWith(pdf(), 'a.pdf') })).status).toBe(403);
      expect((await api('POST', `${T()}/uploads/submissions`, { token: as(id.teacher), form: formWith(pdf(), 'a.pdf') })).status).toBe(403);
    });

    it('jawaban murid: upload -> lampirkan ke tugas -> pengampu bisa unduh, murid lain & non-pengampu tidak', async () => {
      const { db } = await import('@/src/infrastructure/db/index');
      await db!.insert(s.studentProgress).values([
        { id: randomUUID(), enrollmentId: id.enroll2, strapiLessonId: ctx.lText!, status: 'completed' },
        { id: randomUUID(), enrollmentId: id.enroll2, strapiLessonId: ctx.lQuiz!, status: 'completed' },
      ]);

      const up = await api('POST', `${T()}/uploads/submissions`, { token: as(id.student2), form: formWith(pdf(), 'Laporan Dewi.pdf') });
      expect(up.status).toBe(201);
      const fileKey = up.json.data.fileKey as string;
      expect(fileKey.startsWith(`${id.student2}/`)).toBe(true);

      const [owner, name] = fileKey.split('/');
      const dl = (token: string) => api('GET', `${T()}/files/submissions/${owner}/${name}`, { token });
      expect((await dl(as(id.student2))).status).toBe(200);
      expect((await dl(as(id.student))).status).toBe(404);   

      const submit = await api('PUT', stu(`/enrollments/${id.enroll2}/lessons/${ctx.lTask}/submission`), {
        token: as(id.student2), body: { fileKey, fileName: up.json.data.fileName, fileSize: up.json.data.fileSize },
      });
      expect(submit.status).toBe(200);
      expect(submit.json.data.file).toMatchObject({ name: 'Laporan Dewi.pdf', url: `/api/tenants/${tenantId}/files/submissions/${fileKey}` });

      const asTeacher = await dl(as(id.teacher));
      expect(asTeacher.status).toBe(200);
      expect(asTeacher.headers.get('content-disposition')).toMatch(/Laporan Dewi\.pdf/);
      expect((await dl(as(id.admin))).status).toBe(200);
      expect((await dl(as(id.teacher2))).status).toBe(403);
      expect((await dl(as(id.student))).status).toBe(404);
    });

    it('pemakaian storage tenant tercatat dan melewati batas ditolak', async () => {
      const { db } = await import('@/src/infrastructure/db/index');
      const { eq } = await import('drizzle-orm');
      const row = (await db!.select().from(s.tenants).where(eq(s.tenants.id, tenantId)))[0]!;
      expect(row.storageUsedMb).toBe(2);

      await db!.update(s.tenants).set({ storageUsedMb: 5 * 1024 }).where(eq(s.tenants.id, tenantId));
      const full = await api('POST', `${T()}/uploads/materials`, { token: as(id.curriculum), form: formWith(pdf(), 'lagi.pdf') });
      expect(full.status).toBe(403);
      expect(full.json.message).toMatch(/melebihi batas/);
      const leftovers = fs.readdirSync(path.join(storageDir, 'tenants', tenantId, 'materials'));
      expect(leftovers).toHaveLength(1);
    });
  });
});
