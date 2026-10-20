import { describe, expect, it } from 'vitest';
import { randomUUID } from 'crypto';
import { requireEnrollmentAccess } from '@/application/services/LearningAccess';
import type { Actor } from '@/application/services/LearningAccess';
import { LearningRoomUseCase, StudentOverviewUseCase } from '@/application/use-cases/StudentLearningUseCase';
import { AssessmentUseCase, MAX_QUIZ_ATTEMPTS } from '@/application/use-cases/AssessmentUseCase';
import { StudentReportUseCase } from '@/application/use-cases/StudentReportUseCase';
import type { PublishedReportListItem, ReportStore } from '@/domain/learningPorts';
import { makeContext, makeWorld, TENANT } from '../helpers/fakeLearning';

const SID = randomUUID();
const student: Actor = { id: SID, role: 'student', name: 'Andi' };
const teacher: Actor = { id: 'tch-1', role: 'teacher', name: 'Bu Guru' };
const otherTeacher: Actor = { id: 'tch-2', role: 'teacher' };
const admin: Actor = { id: 'adm-1', role: 'tenant_admin' };

function world(overrides: Parameters<typeof makeContext>[0] = {}) {
  const w = makeWorld();
  w.context.add(makeContext({ studentId: SID, ...overrides }));
  return w;
}

const answersAllCorrect = [{ questionId: 'q1', optionIds: ['b'] }, { questionId: 'q2', optionIds: ['a', 'b'] }];
const answersWrong = [{ questionId: 'q1', optionIds: ['a'] }, { questionId: 'q2', optionIds: ['c'] }];

describe('Akses enrollment (requireEnrollmentAccess)', () => {
  const access = (actor: Actor, opts: { write?: boolean } = {}, tenant = TENANT, id = 'enr-1', w = world()) =>
    requireEnrollmentAccess(w.context, tenant, id, actor, opts);

  it('murid pemilik, teacher pengampu, dan tenant admin boleh membaca', async () => {
    for (const actor of [student, teacher, admin, { id: 'sa', role: 'super_admin' as const }]) {
      await expect(access(actor)).resolves.toMatchObject({ id: 'enr-1' });
    }
  });

  it.each([
    ['murid lain (dianggap tidak ada)', { id: randomUUID(), role: 'student' as const }, 404],
    ['teacher yang tidak mengampu', otherTeacher, 403],
    ['curriculum', { id: 'cur', role: 'curriculum' as const }, 403],
  ])('menolak: %s', async (_label, actor, status) => {
    await expect(access(actor as Actor)).rejects.toMatchObject({ statusCode: status });
  });

  it('enrollment tidak ada / milik tenant lain -> 404', async () => {
    await expect(access(student, {}, TENANT, 'tidak-ada')).rejects.toMatchObject({ statusCode: 404 });
    await expect(access(admin, {}, 'tenant-lain')).rejects.toMatchObject({ statusCode: 404 });
  });

  it('teacher pengampu lewat mentor privat (bukan kelas) juga diakui', async () => {
    const w = world({ classId: null, className: null, classMentorIds: [], mentorId: 'tch-9' });
    await expect(requireEnrollmentAccess(w.context, TENANT, 'enr-1', { id: 'tch-9', role: 'teacher' })).resolves.toBeTruthy();
    await expect(requireEnrollmentAccess(w.context, TENANT, 'enr-1', teacher)).rejects.toMatchObject({ statusCode: 403 });
  });

  it('aksi menulis hanya untuk murid pemilik', async () => {
    for (const actor of [teacher, admin]) {
      await expect(access(actor, { write: true })).rejects.toMatchObject({ statusCode: 403 });
    }
    await expect(access(student, { write: true })).resolves.toBeTruthy();
  });

  it('murid: course draft -> 403, dropped -> 403, completed -> baca boleh tapi tulis 409', async () => {
    await expect(access(student, {}, TENANT, 'enr-1', world({ courseStatus: 'draft' }))).rejects.toMatchObject({ statusCode: 403 });
    await expect(access(student, {}, TENANT, 'enr-1', world({ status: 'dropped' }))).rejects.toMatchObject({ statusCode: 403 });
    const done = world({ status: 'completed' });
    await expect(access(student, {}, TENANT, 'enr-1', done)).resolves.toBeTruthy();
    await expect(access(student, { write: true }, TENANT, 'enr-1', done)).rejects.toMatchObject({ statusCode: 409 });
  });

  it('teacher/admin tetap bisa membaca course draft (untuk pemeriksaan)', async () => {
    await expect(access(teacher, {}, TENANT, 'enr-1', world({ courseStatus: 'draft' }))).resolves.toBeTruthy();
  });

  it('enrollment yang belum terhubung ke course -> 409', async () => {
    await expect(access(admin, {}, TENANT, 'enr-1', world({ courseId: null, strapiCourseId: null }))).rejects.toMatchObject({ statusCode: 409 });
  });
});

describe('Learning Room', () => {
  it('outline menandai lesson sequential dan menunjuk lesson lanjutan', async () => {
    const w = world();
    const out = await new LearningRoomUseCase(w.deps).outline(TENANT, 'enr-1', student);
    expect(out.modules.flatMap((m) => m.lessons.map((l) => l.state))).toEqual(['available', 'locked', 'locked', 'locked']);
    expect(out.resumeLessonId).toBe('l-text');
    expect(out.progress).toMatchObject({ completedLessons: 0, totalLessons: 4, percent: 0 });
  });

  it('course free_roam: semua lesson terbuka dan boleh diselesaikan tidak berurutan', async () => {
    const w = world({ learningType: 'free_roam' });
    const room = new LearningRoomUseCase(w.deps);
    expect((await room.outline(TENANT, 'enr-1', student)).modules.flatMap((m) => m.lessons.map((l) => l.state))).toEqual(['available', 'available', 'available', 'available']);
    await expect(room.complete(TENANT, 'enr-1', 'l-last', student)).resolves.toMatchObject({ state: 'completed' });
  });

  it('murid tidak bisa membuka lesson terkunci; teacher yang meninjau bisa', async () => {
    const w = world();
    const room = new LearningRoomUseCase(w.deps);
    await expect(room.lesson(TENANT, 'enr-1', 'l-task', student)).rejects.toMatchObject({ statusCode: 403 });
    await expect(room.lesson(TENANT, 'enr-1', 'l-task', teacher)).resolves.toMatchObject({ id: 'l-task' });
  });

  it('membuka lesson menandai "in_progress" hanya untuk murid, dan tidak menurunkan yang sudah selesai', async () => {
    const w = world();
    const room = new LearningRoomUseCase(w.deps);
    await room.lesson(TENANT, 'enr-1', 'l-text', teacher);
    expect(w.progress.rows).toHaveLength(0);

    await room.lesson(TENANT, 'enr-1', 'l-text', student);
    expect(w.progress.rows).toMatchObject([{ lessonId: 'l-text', status: 'in_progress' }]);

    await room.complete(TENANT, 'enr-1', 'l-text', student);
    await room.lesson(TENANT, 'enr-1', 'l-text', student);
    expect(w.progress.rows[0]!.status).toBe('completed');
  });

  it('payload kuis untuk murid tidak memuat kunci jawaban maupun penjelasan', async () => {
    const w = world();
    w.progress.rows.push({ enrollmentId: 'enr-1', lessonId: 'l-text', status: 'completed', score: null, feedback: null, completedAt: new Date(), updatedAt: new Date() });
    const lesson = await new LearningRoomUseCase(w.deps).lesson(TENANT, 'enr-1', 'l-quiz', student);
    expect(JSON.stringify(lesson.quiz)).not.toMatch(/correct|explanation|Karena/);
    expect(lesson.quiz!.questions[1]).toMatchObject({ id: 'q2', multipleAnswers: true });
    expect(lesson).toMatchObject({ previousLessonId: 'l-text', nextLessonId: 'l-task', attempts: 0, submission: null });
  });

  it('complete: kuis/tugas ditolak, lesson terkunci ditolak, selesai memajukan progres dan mendeteksi tamat', async () => {
    const w = world();
    const room = new LearningRoomUseCase(w.deps);
    await expect(room.complete(TENANT, 'enr-1', 'l-last', student)).rejects.toMatchObject({ statusCode: 403 });

    const first = await room.complete(TENANT, 'enr-1', 'l-text', student);
    expect(first).toMatchObject({ nextLessonId: 'l-quiz', courseCompleted: false });
    await expect(room.complete(TENANT, 'enr-1', 'l-quiz', student)).rejects.toMatchObject({ statusCode: 409 });

    for (const id of ['l-quiz', 'l-task']) w.progress.rows.push({ enrollmentId: 'enr-1', lessonId: id, status: 'completed', score: null, feedback: null, completedAt: new Date(), updatedAt: new Date() });
    const last = await room.complete(TENANT, 'enr-1', 'l-last', student);
    expect(last).toMatchObject({ courseCompleted: true, nextLessonId: null });
    expect(last.progress.percent).toBe(100);
  });

  it('complete berulang bersifat idempoten', async () => {
    const w = world();
    const room = new LearningRoomUseCase(w.deps);
    await room.complete(TENANT, 'enr-1', 'l-text', student);
    await room.complete(TENANT, 'enr-1', 'l-text', student);
    expect(w.progress.rows.filter((r) => r.lessonId === 'l-text')).toHaveLength(1);
  });

  it('lesson yang bukan bagian course -> 404; layanan konten mati -> 503 dengan pesan ramah', async () => {
    const w = world();
    await expect(new LearningRoomUseCase(w.deps).lesson(TENANT, 'enr-1', 'lesson-asing', student)).rejects.toMatchObject({ statusCode: 404 });
    w.content.unavailable = true;
    await expect(new LearningRoomUseCase(w.deps).outline(TENANT, 'enr-1', student)).rejects.toMatchObject({ statusCode: 503, message: expect.stringContaining('tidak tersedia') });
  });

  it('konten course milik tenant lain di CMS -> 409 (bukan bocor ke murid)', async () => {
    const w = world();
    w.content.courses.get('strapi-1')!.tenantId = 'tenant-lain';
    await expect(new LearningRoomUseCase(w.deps).outline(TENANT, 'enr-1', student)).rejects.toMatchObject({ statusCode: 409 });
  });
});

describe('Assessment: kuis', () => {
  const unlockQuiz = (w: ReturnType<typeof world>) => w.progress.rows.push({ enrollmentId: 'enr-1', lessonId: 'l-text', status: 'completed', score: null, feedback: null, completedAt: new Date(), updatedAt: new Date() });

  it('lulus: percobaan tercatat, lesson selesai dengan skor, dan lesson berikutnya ditunjukkan', async () => {
    const w = world(); unlockQuiz(w);
    const out = await new AssessmentUseCase(w.deps, w.files).submitQuiz(TENANT, 'enr-1', 'l-quiz', answersAllCorrect, student);
    expect(out).toMatchObject({ attempt: 1, score: 100, passed: true, nextLessonId: 'l-task' });
    expect(w.submissions.rows[0]).toMatchObject({ kind: 'quiz', status: 'graded', passed: true, score: 100, maxScore: 100 });
    expect(w.progress.rows.find((r) => r.lessonId === 'l-quiz')).toMatchObject({ status: 'completed', score: 100 });
  });

  it('gagal: tercatat, lesson belum selesai, tidak ada petunjuk lesson berikutnya', async () => {
    const w = world(); unlockQuiz(w);
    const out = await new AssessmentUseCase(w.deps, w.files).submitQuiz(TENANT, 'enr-1', 'l-quiz', answersWrong, student);
    expect(out).toMatchObject({ passed: false, nextLessonId: null, score: 0 });
    expect(w.progress.rows.find((r) => r.lessonId === 'l-quiz')!.status).toBe('in_progress');
  });

  it('percobaan bertambah; lulus di percobaan kedua menyelesaikan lesson', async () => {
    const w = world(); unlockQuiz(w);
    const uc = new AssessmentUseCase(w.deps, w.files);
    await uc.submitQuiz(TENANT, 'enr-1', 'l-quiz', answersWrong, student);
    const second = await uc.submitQuiz(TENANT, 'enr-1', 'l-quiz', answersAllCorrect, student);
    expect(second.attempt).toBe(2);
    expect(w.progress.rows.find((r) => r.lessonId === 'l-quiz')!.status).toBe('completed');
  });

  it('batas percobaan ditegakkan', async () => {
    const w = world(); unlockQuiz(w);
    for (let attempt = 1; attempt <= MAX_QUIZ_ATTEMPTS; attempt++) {
      await w.submissions.create({ tenantId: TENANT, enrollmentId: 'enr-1', lessonId: 'l-quiz', kind: 'quiz', attempt, status: 'graded', score: 0, maxScore: 100, passed: false });
    }
    await expect(new AssessmentUseCase(w.deps, w.files).submitQuiz(TENANT, 'enr-1', 'l-quiz', answersAllCorrect, student)).rejects.toMatchObject({ statusCode: 409 });
  });

  it('ditolak: lesson terkunci, bukan kuis, kuis tanpa soal, bukan pemilik, atau teacher', async () => {
    const w = world();
    const uc = new AssessmentUseCase(w.deps, w.files);
    await expect(uc.submitQuiz(TENANT, 'enr-1', 'l-quiz', answersAllCorrect, student)).rejects.toMatchObject({ statusCode: 403 });

    unlockQuiz(w);
    await expect(uc.submitQuiz(TENANT, 'enr-1', 'l-text', [], student)).rejects.toMatchObject({ statusCode: 409 });
    await expect(uc.submitQuiz(TENANT, 'enr-1', 'l-quiz', answersAllCorrect, teacher)).rejects.toMatchObject({ statusCode: 403 });
    await expect(uc.submitQuiz(TENANT, 'enr-1', 'l-quiz', answersAllCorrect, { id: randomUUID(), role: 'student' })).rejects.toMatchObject({ statusCode: 404 });

    w.content.lessons.get('l-quiz')!.quiz = { passingScore: 70, questions: [] };
    await expect(uc.submitQuiz(TENANT, 'enr-1', 'l-quiz', [], student)).rejects.toMatchObject({ statusCode: 409, message: expect.stringContaining('belum punya soal') });
    expect(w.submissions.rows).toHaveLength(0);
  });
});

describe('Assessment: tugas', () => {
  const unlockTask = (w: ReturnType<typeof world>) => {
    for (const id of ['l-text', 'l-quiz']) w.progress.rows.push({ enrollmentId: 'enr-1', lessonId: id, status: 'completed', score: null, feedback: null, completedAt: new Date(), updatedAt: new Date() });
  };
  const submit = (w: ReturnType<typeof world>, input: Parameters<AssessmentUseCase['submitAssignment']>[3], actor: Actor = student) =>
    new AssessmentUseCase(w.deps, w.files).submitAssignment(TENANT, 'enr-1', 'l-task', input, actor);

  it('pengiriman pertama = menunggu penilaian dengan batas nilai dari konfigurasi tugas', async () => {
    const w = world(); unlockTask(w);
    const out = await submit(w, { text: '  Jawabanku  ' });
    expect(out).toMatchObject({ status: 'submitted', awaitingGrading: true, attempt: 1, textContent: 'Jawabanku', maxScore: 50 });
    expect(w.progress.rows.find((r) => r.lessonId === 'l-task')!.status).toBe('in_progress');
  });

  it('boleh direvisi selama belum dinilai (record yang sama), terkunci setelah dinilai', async () => {
    const w = world(); unlockTask(w);
    const first = await submit(w, { text: 'v1' });
    const second = await submit(w, { text: 'v2', url: 'https://example.com' });
    expect(second.id).toBe(first.id);
    expect(w.submissions.rows).toHaveLength(1);
    expect(w.submissions.rows[0]).toMatchObject({ textContent: 'v2', url: 'https://example.com' });

    await w.submissions.applyGrade(first.id, { score: 40, maxScore: 50, feedback: null, gradedBy: 'tch-1' });
    await expect(submit(w, { text: 'v3' })).rejects.toMatchObject({ statusCode: 409 });
  });

  it.each([
    ['kosong', {}, 'Isi jawaban'],
    ['teks kosong spasi', { text: '   ' }, 'Isi jawaban'],
    ['URL bukan http', { url: 'javascript:alert(1)' }, 'http/https'],
    ['teks terlalu panjang', { text: 'x'.repeat(50_001) }, '50000'],
  ])('validasi: %s', async (_label, input, fragment) => {
    const w = world(); unlockTask(w);
    await expect(submit(w, input)).rejects.toMatchObject({ statusCode: 400, message: expect.stringContaining(fragment) });
  });

  it('hanya menerima jenis pengumpulan yang diizinkan tugas', async () => {
    const w = world(); unlockTask(w);
    w.content.lessons.get('l-task')!.assignment = { maxScore: 50, submissionTypes: ['file'] };
    await expect(submit(w, { text: 'teks' })).rejects.toMatchObject({ statusCode: 400, message: expect.stringContaining('teks') });
    await expect(submit(w, { url: 'https://a.id' })).rejects.toMatchObject({ statusCode: 400 });
  });

  it('file: harus milik pengirim, berformat kunci yang valid, dan benar-benar ada di storage', async () => {
    const w = world(); unlockTask(w);
    const mine = `${SID}/${randomUUID()}.pdf`;
    await expect(submit(w, { fileKey: mine })).rejects.toMatchObject({ statusCode: 400 });         

    w.files.add(TENANT, 'submissions', mine);
    const ok = await submit(w, { fileKey: mine, fileName: 'laporan.pdf', fileSize: 1234 });
    expect(ok.file).toMatchObject({ name: 'laporan.pdf', size: 1234, url: `/api/tenants/${TENANT}/files/submissions/${mine}` });

    const theirs = `${randomUUID()}/${randomUUID()}.pdf`;
    w.files.add(TENANT, 'submissions', theirs);
    await expect(submit(w, { fileKey: theirs })).rejects.toMatchObject({ statusCode: 400 });          
    await expect(submit(w, { fileKey: `${SID}/../../x.pdf` })).rejects.toMatchObject({ statusCode: 400 });
  });

  it('tugas terkunci / lesson bukan tugas / teacher -> ditolak', async () => {
    const locked = world();
    await expect(submit(locked, { text: 'x' })).rejects.toMatchObject({ statusCode: 403 });
    const w = world(); unlockTask(w);
    await expect(new AssessmentUseCase(w.deps, w.files).submitAssignment(TENANT, 'enr-1', 'l-text', { text: 'x' }, student)).rejects.toMatchObject({ statusCode: 409 });
    await expect(submit(w, { text: 'x' }, teacher)).rejects.toMatchObject({ statusCode: 403 });
  });
});

describe('Overview murid & Report Viewer', () => {
  it('resume menunjuk enrollment yang paling baru aktif; tenggat dan tugas tertunda muncul di to-do', async () => {
    const w = world();
    w.context.add(makeContext({ id: 'enr-2', studentId: SID, strapiCourseId: 'strapi-2', courseId: 'course-2', courseName: 'Fisika', classId: 'class-2', className: 'Kelas B' }));
    w.content.seed('strapi-2');
    w.content.courses.get('strapi-2')!.name = 'Fisika';
    const old = new Date('2026-10-01T00:00:00Z'); const recent = new Date('2026-10-17T00:00:00Z');
    w.progress.rows.push(
      { enrollmentId: 'enr-1', lessonId: 'l-text', status: 'completed', score: null, feedback: null, completedAt: old, updatedAt: old },
      { enrollmentId: 'enr-2', lessonId: 'l-text', status: 'completed', score: null, feedback: null, completedAt: recent, updatedAt: recent },
    );
    w.context.milestones = [
      { id: 'ms-2', classId: 'class-2', className: 'Kelas B', title: 'UTS', dueDate: new Date('2026-11-01') },
      { id: 'ms-1', classId: 'class-1', className: 'Kelas A', title: 'Kuis 1', dueDate: new Date('2026-10-20') },
      { id: 'ms-0', classId: 'class-1', className: 'Kelas A', title: 'Lewat', dueDate: new Date('2026-09-01') },
    ];

    const out = await new StudentOverviewUseCase(w.deps).execute(TENANT, SID, new Date('2026-10-18T00:00:00Z'));
    expect(out.resume).toMatchObject({ courseName: 'Fisika', resumeLesson: { id: 'l-quiz' } });
    expect(out.todo.deadlines.map((d) => d.title)).toEqual(['Kuis 1', 'UTS']);
    expect(out.todo.pendingAssessments.map((p) => [p.courseName, p.title])).toEqual([['Matematika', 'Kuis'], ['Fisika', 'Kuis']]);
    expect(out.enrollments.map((e) => e.progress.percent)).toEqual([25, 25]);
  });

  it('course draft disembunyikan dari murid; CMS mati tidak menjatuhkan seluruh dashboard', async () => {
    const w = world({ courseStatus: 'draft' });
    expect((await new StudentOverviewUseCase(w.deps).execute(TENANT, SID)).enrollments).toEqual([]);

    const down = world();
    down.content.unavailable = true;
    const out = await new StudentOverviewUseCase(down.deps).execute(TENANT, SID);
    expect(out.enrollments[0]).toMatchObject({ courseName: 'Matematika', resumeLesson: null, progress: { totalLessons: null, percent: null } });
    expect(out.resume).toBeNull();
  });

  it('rapor hanya terlihat setelah terbit; draft tidak bocor', async () => {
    const w = world();
    const uc = new StudentReportUseCase(w.deps, w.reports);
    await expect(uc.getPublished(TENANT, 'enr-1', student)).rejects.toMatchObject({ statusCode: 404 });

    const draft = await w.reports.saveDraft({ tenantId: TENANT, enrollmentId: 'enr-1', gradingStyle: 'milestone', finalScore: 80, mentorNotes: null, metadata: {}, issuedBy: 'tch-1' });
    await expect(uc.getPublished(TENANT, 'enr-1', student)).rejects.toMatchObject({ statusCode: 404 });
    await expect(uc.getPublished(TENANT, 'enr-1', teacher)).rejects.toMatchObject({ statusCode: 404 });

    await w.reports.publish(draft.id, { issuedBy: 'tch-1', finalScore: 80, metadata: { ok: true } });
    expect(await uc.getPublished(TENANT, 'enr-1', student)).toMatchObject({ status: 'published', finalScore: 80, metadata: { ok: true } });
    await expect(uc.getPublished(TENANT, 'enr-1', { id: randomUUID(), role: 'student' })).rejects.toMatchObject({ statusCode: 404 });
  });

  it('pusat nilai: status per kuis/tugas (belum kirim / menunggu / dinilai) dan skor terbaik', async () => {
    const w = world();
    await w.submissions.create({ tenantId: TENANT, enrollmentId: 'enr-1', lessonId: 'l-quiz', kind: 'quiz', attempt: 1, status: 'graded', score: 50, maxScore: 100, passed: false });
    await w.submissions.create({ tenantId: TENANT, enrollmentId: 'enr-1', lessonId: 'l-quiz', kind: 'quiz', attempt: 2, status: 'graded', score: 100, maxScore: 100, passed: true });
    await w.submissions.create({ tenantId: TENANT, enrollmentId: 'enr-1', lessonId: 'l-task', kind: 'assignment', attempt: 1, status: 'submitted', maxScore: 50 });

    const grades = await new StudentReportUseCase(w.deps, w.reports).grades(TENANT, 'enr-1', student);
    expect(grades.items.map((i) => [i.title, i.status, i.attempts, i.bestPercent])).toEqual([['Kuis', 'graded', 2, 100], ['Tugas', 'waiting_for_grading', 1, null]]);
  });
});

describe('Beranda & rapor murid untuk staff (read-only)', () => {
  function twoEnrollments() {
    const w = world();
    w.context.add(makeContext({ id: 'enr-2', studentId: SID, strapiCourseId: 'strapi-2', courseId: 'course-2', courseName: 'Fisika', classId: 'class-2', className: 'Kelas B', classMentorIds: ['tch-7'] }));
    w.content.seed('strapi-2');
    return w;
  }
  const names = (out: { enrollments: Array<{ enrollmentId: string }> }) => out.enrollments.map((e) => e.enrollmentId).sort();

  it('tenant admin melihat semua enrollment murid, sama seperti yang dilihat murid', async () => {
    const w = twoEnrollments();
    const asAdmin = await new StudentOverviewUseCase(w.deps).execute(TENANT, SID, new Date(), admin);
    const asStudent = await new StudentOverviewUseCase(w.deps).execute(TENANT, SID);
    expect(names(asAdmin)).toEqual(['enr-1', 'enr-2']);
    expect(names(asAdmin)).toEqual(names(asStudent));
  });

  it('teacher hanya melihat enrollment yang ia ampu', async () => {
    const w = twoEnrollments();
    expect(names(await new StudentOverviewUseCase(w.deps).execute(TENANT, SID, new Date(), teacher))).toEqual(['enr-1']);
    expect(names(await new StudentOverviewUseCase(w.deps).execute(TENANT, SID, new Date(), { id: 'tch-7', role: 'teacher' }))).toEqual(['enr-2']);
  });

  it('feedback terbaru milik enrollment guru lain tidak ikut terlihat oleh teacher', async () => {
    const w = twoEnrollments();
    const first = await w.submissions.create({ tenantId: TENANT, enrollmentId: 'enr-1', lessonId: 'l-task', kind: 'assignment', attempt: 1, status: 'submitted', maxScore: 50 });
    const second = await w.submissions.create({ tenantId: TENANT, enrollmentId: 'enr-2', lessonId: 'l-task', kind: 'assignment', attempt: 1, status: 'submitted', maxScore: 50 });
    await w.submissions.applyGrade(first.id, { score: 40, maxScore: 50, feedback: 'Rapi', gradedBy: 'tch-1' });
    await w.submissions.applyGrade(second.id, { score: 10, maxScore: 50, feedback: 'Kurang', gradedBy: 'tch-7' });

    const forTeacher = await new StudentOverviewUseCase(w.deps).execute(TENANT, SID, new Date(), teacher);
    expect(forTeacher.recentFeedback.map((f) => f.feedback)).toEqual(['Rapi']);
    const forAdmin = await new StudentOverviewUseCase(w.deps).execute(TENANT, SID, new Date(), admin);
    expect(forAdmin.recentFeedback.map((f) => f.feedback).sort()).toEqual(['Kurang', 'Rapi']);
  });

  it('teacher yang tidak mengampu murid ini, atau murid yang tidak ada -> 404 (tidak membuka keberadaan murid)', async () => {
    const w = twoEnrollments();
    await expect(new StudentOverviewUseCase(w.deps).execute(TENANT, SID, new Date(), otherTeacher)).rejects.toMatchObject({ statusCode: 404 });
    await expect(new StudentOverviewUseCase(w.deps).execute(TENANT, randomUUID(), new Date(), teacher)).rejects.toMatchObject({ statusCode: 404 });
    await expect(new StudentOverviewUseCase(w.deps).execute('tenant-lain', SID, new Date(), teacher)).rejects.toMatchObject({ statusCode: 404 });
  });

  it('daftar rapor terbit: teacher hanya melihat rapor enrollment yang ia ampu, admin melihat semua', async () => {
    const w = twoEnrollments();
    const listing: PublishedReportListItem[] = [];
    for (const [enrollmentId, courseName, className] of [['enr-1', 'Matematika', 'Kelas A'], ['enr-2', 'Fisika', 'Kelas B']] as const) {
      const draft = await w.reports.saveDraft({ tenantId: TENANT, enrollmentId, gradingStyle: 'milestone', finalScore: 80, mentorNotes: null, metadata: {}, issuedBy: 'tch-1' });
      const published = await w.reports.publish(draft.id, { issuedBy: 'tch-1', finalScore: 80, metadata: {} });
      listing.push({ ...published, courseName, className });
    }
    const reports: ReportStore = {
      findByEnrollment: (id) => w.reports.findByEnrollment(id),
      saveDraft: (input) => w.reports.saveDraft(input),
      publish: (id, input) => w.reports.publish(id, input),
      listPublishedForStudent: async () => listing,
    };
    const uc = new StudentReportUseCase(w.deps, reports);

    expect((await uc.listPublished(TENANT, SID, teacher)).map((r) => r.enrollmentId)).toEqual(['enr-1']);
    expect((await uc.listPublished(TENANT, SID, admin)).map((r) => r.enrollmentId).sort()).toEqual(['enr-1', 'enr-2']);
    expect((await uc.listPublished(TENANT, SID)).map((r) => r.enrollmentId).sort()).toEqual(['enr-1', 'enr-2']);
    await expect(uc.listPublished(TENANT, SID, otherTeacher)).rejects.toMatchObject({ statusCode: 404 });
  });
});
