import { describe, expect, it, vi } from 'vitest';
import { randomUUID } from 'crypto';
import type { Actor } from '@/application/services/LearningAccess';
import {
  GradingCenterUseCase, SendStudentMessageUseCase, TeacherClassesUseCase, TeacherOverviewUseCase,
} from '@/application/use-cases/TeacherUseCases';
import { ReportBuilderUseCase } from '@/application/use-cases/ReportBuilderUseCase';
import { resolveGradingStyle } from '@/application/services/LearningAccess';
import type { ScopeClassRow, ScopeEnrollmentRow } from '@/domain/learningPorts';
import { makeContext, makeWorld, TENANT } from '../helpers/fakeLearning';

const SID = randomUUID();
const teacher: Actor = { id: 'tch-1', role: 'teacher', name: 'Bu Guru' };
const stranger: Actor = { id: 'tch-2', role: 'teacher', name: 'Pak Lain' };
const admin: Actor = { id: 'adm-1', role: 'tenant_admin', name: 'Admin' };
const student: Actor = { id: SID, role: 'student' };

const DAY = 24 * 3600 * 1000;
const NOW = new Date('2026-10-18T12:00:00Z');
const ago = (ms: number) => new Date(NOW.getTime() - ms);

const row = (o: Partial<ScopeEnrollmentRow> = {}): ScopeEnrollmentRow => ({
  enrollmentId: 'e1', studentId: 's1', studentName: 'Siswa', studentEmail: 's@t.id', courseId: 'c', courseName: 'Mat', totalLessons: 10,
  classId: 'k', className: 'Kelas', status: 'active', startDate: null, createdAt: new Date('2026-09-01T00:00:00Z'),
  completedLessons: 3, lastActivityAt: null, failedQuizzes: 0, pendingGrading: 0, ...o,
});

function world(ctx: Parameters<typeof makeContext>[0] = {}) {
  const w = makeWorld();
  w.context.add(makeContext({ studentId: SID, ...ctx }));
  return w;
}

async function seedAssignment(w: ReturnType<typeof world>, enrollmentId = 'enr-1', text = 'Jawaban') {
  return w.submissions.create({ tenantId: TENANT, enrollmentId, lessonId: 'l-task', kind: 'assignment', attempt: 1, status: 'submitted', maxScore: 50, textContent: text });
}

describe('Teacher Overview: "perlu perhatian"', () => {
  const run = (rows: ScopeEnrollmentRow[], classes: ScopeClassRow[] = []) => {
    const w = makeWorld();
    w.context.scopeRows = rows;
    w.context.scopeClasses = classes;
    return new TeacherOverviewUseCase(w.context, w.submissions).execute(TENANT, { teacherId: 'tch-1' }, NOW);
  };

  it('murid macet: tidak ada aktivitas LEBIH dari 7 hari (tepat 7 hari belum dihitung)', async () => {
    const out = await run([
      row({ enrollmentId: 'tepat', studentId: 'a', lastActivityAt: ago(7 * DAY) }),
      row({ enrollmentId: 'lewat', studentId: 'b', lastActivityAt: ago(7 * DAY + 1) }),
      row({ enrollmentId: 'baru', studentId: 'c', lastActivityAt: ago(DAY) }),
    ]);
    expect(out.attentionNeeded.items.map((i) => i.enrollmentId)).toEqual(['lewat']);
    expect(out.attentionNeeded.items[0]).toMatchObject({ reasons: ['stuck'], daysInactive: 7 });
  });

  it('tanpa aktivitas sama sekali: patokan jatuh ke tanggal mulai, lalu tanggal enrollment', async () => {
    const out = await run([
      row({ enrollmentId: 'mulai-lama', studentId: 'a', startDate: ago(20 * DAY), createdAt: ago(30 * DAY) }),
      row({ enrollmentId: 'mulai-baru', studentId: 'b', startDate: ago(2 * DAY), createdAt: ago(30 * DAY) }),
      row({ enrollmentId: 'tanpa-mulai-lama', studentId: 'c', startDate: null, createdAt: ago(10 * DAY) }),
      row({ enrollmentId: 'tanpa-mulai-baru', studentId: 'd', startDate: null, createdAt: ago(1 * DAY) }),
    ]);
    expect(out.attentionNeeded.items.map((i) => i.enrollmentId).sort()).toEqual(['mulai-lama', 'tanpa-mulai-lama']);
  });

  it('bukan macet: belum waktunya mulai, atau semua lesson sudah selesai', async () => {
    const out = await run([
      row({ enrollmentId: 'belum-mulai', studentId: 'a', startDate: new Date(NOW.getTime() + 3 * DAY), lastActivityAt: ago(30 * DAY) }),
      row({ enrollmentId: 'tamat', studentId: 'b', completedLessons: 10, totalLessons: 10, lastActivityAt: ago(30 * DAY) }),
    ]);
    expect(out.attentionNeeded.total).toBe(0);
  });

  it('total lesson tidak diketahui dianggap belum tamat', async () => {
    const out = await run([row({ totalLessons: null, completedLessons: 0, lastActivityAt: ago(9 * DAY) })]);
    expect(out.attentionNeeded.items[0]!.reasons).toEqual(['stuck']);
  });

  it('gagal kuis muncul sendiri; yang punya dua alasan diurutkan paling atas', async () => {
    const out = await run([
      row({ enrollmentId: 'idle', studentId: 'a', lastActivityAt: ago(20 * DAY) }),
      row({ enrollmentId: 'gagal', studentId: 'b', lastActivityAt: ago(DAY), failedQuizzes: 2 }),
      row({ enrollmentId: 'dua', studentId: 'c', lastActivityAt: ago(10 * DAY), failedQuizzes: 1 }),
    ]);
    expect(out.attentionNeeded.items.map((i) => [i.enrollmentId, i.reasons])).toEqual([
      ['dua', ['stuck', 'failed_quiz']], ['idle', ['stuck']], ['gagal', ['failed_quiz']],
    ]);
  });

  it('metrik: murid aktif dihitung unik per murid, tugas menunggu, kelas mendatang diurutkan', async () => {
    const w = makeWorld();
    w.context.scopeRows = [row({ enrollmentId: 'e1', studentId: 'sama' }), row({ enrollmentId: 'e2', studentId: 'sama' }), row({ enrollmentId: 'e3', studentId: 'lain' })];
    const cls = (id: string, o: Partial<ScopeClassRow>): ScopeClassRow => ({ id, name: id, courseId: 'c', courseName: 'Mat', totalLessons: 5, status: 'active', scheduleNote: null, startDate: null, endDate: null, activeStudents: 0, pendingGrading: 0, ...o });
    w.context.scopeClasses = [
      cls('nanti', { startDate: new Date(NOW.getTime() + 10 * DAY) }), cls('besok', { startDate: new Date(NOW.getTime() + DAY) }),
      cls('sudah-lewat', { startDate: ago(DAY) }), cls('selesai', { status: 'completed', startDate: new Date(NOW.getTime() + DAY) }), cls('tanpa-jadwal', {}),
    ];
    w.context.add(makeContext({ id: 'enr-9', studentId: 's9' }));
    await seedAssignment(w, 'enr-9');
    const out = await new TeacherOverviewUseCase(w.context, w.submissions).execute(TENANT, { teacherId: 'tch-1' }, NOW);
    expect(out.metrics).toEqual({ activeStudents: 2, tasksNeedGrading: 1, upcomingClasses: 2 });
    expect(out.upcomingClasses.map((c) => c.id)).toEqual(['besok', 'nanti']);
  });

  it('batas jumlah daftar perhatian dihormati, total tetap utuh', async () => {
    const rows = Array.from({ length: 5 }, (_, i) => row({ enrollmentId: `e${i}`, studentId: `s${i}`, lastActivityAt: ago((10 + i) * DAY) }));
    const w = makeWorld(); w.context.scopeRows = rows;
    const out = await new TeacherOverviewUseCase(w.context, w.submissions).execute(TENANT, { teacherId: null }, NOW, 2);
    expect(out.attentionNeeded).toMatchObject({ total: 5 });
    expect(out.attentionNeeded.items).toHaveLength(2);
    expect(out.attentionNeeded.items[0]!.enrollmentId).toBe('e4'); 
  });
});

describe('My Classes & Roster', () => {
  it('kelas di luar scope -> 404; roster memuat progres dalam persen', async () => {
    const w = world();
    w.context.scopeClasses = [{ id: 'class-1', name: 'Kelas A', courseId: 'c', courseName: 'Mat', totalLessons: 10, status: 'active', scheduleNote: null, startDate: null, endDate: null, activeStudents: 1, pendingGrading: 0 }];
    w.context.scopeRows = [row({ classId: 'class-1', completedLessons: 5, totalLessons: 10 })];
    const uc = new TeacherClassesUseCase({ ...w.deps, reports: w.reports });
    const detail = await uc.getClass(TENANT, 'class-1', teacher);
    expect(detail.roster[0]).toMatchObject({ studentName: 'Siswa', progress: { completedLessons: 5, totalLessons: 10, percent: 50 } });
    await expect(uc.getClass(TENANT, 'kelas-lain', teacher)).rejects.toMatchObject({ statusCode: 404 });
  });

  it('detail murid: status tiap lesson + ringkasan pengumpulan + status rapor; guru non-pengampu ditolak', async () => {
    const w = world();
    await seedAssignment(w);
    await w.submissions.create({ tenantId: TENANT, enrollmentId: 'enr-1', lessonId: 'l-quiz', kind: 'quiz', attempt: 1, status: 'graded', score: 100, maxScore: 100, passed: true });
    const uc = new TeacherClassesUseCase({ ...w.deps, reports: w.reports });
    const detail = await uc.studentDetail(TENANT, 'enr-1', teacher);
    expect(detail.student).toMatchObject({ name: 'Andi' });
    expect(detail.lessons.find((l) => l.lessonId === 'l-task')!.submission).toMatchObject({ status: 'submitted', attempts: 1 });
    expect(detail.lessons.find((l) => l.lessonId === 'l-quiz')!.submission).toMatchObject({ bestPercent: 100 });
    expect(detail.report).toBeNull();
    await expect(uc.studentDetail(TENANT, 'enr-1', stranger)).rejects.toMatchObject({ statusCode: 403 });
  });
});

describe('Grading Center', () => {
  const uc = (w: ReturnType<typeof world>) => new GradingCenterUseCase(w.deps);

  it('antrean: default hanya "submitted", diperkaya judul lesson, dan dibatasi scope', async () => {
    const w = world();
    await seedAssignment(w);
    const mine = await uc(w).queue(TENANT, teacher, { page: 1, limit: 10 });
    expect(mine.items).toHaveLength(1);
    expect(mine.items[0]).toMatchObject({ studentName: 'Andi', lessonTitle: 'Tugas', status: 'submitted' });
    expect((await uc(w).queue(TENANT, stranger, { page: 1, limit: 10 })).items).toEqual([]);
    expect((await uc(w).queue(TENANT, admin, { page: 1, limit: 10 })).pagination.totalItems).toBe(1);
  });

  it('kuis tidak pernah masuk antrean dan tidak bisa dinilai manual', async () => {
    const w = world();
    const quiz = await w.submissions.create({ tenantId: TENANT, enrollmentId: 'enr-1', lessonId: 'l-quiz', kind: 'quiz', attempt: 1, status: 'graded', score: 50, maxScore: 100, passed: false });
    expect((await uc(w).queue(TENANT, admin, { page: 1, limit: 10, status: 'graded' })).items).toEqual([]);
    await expect(uc(w).grade(TENANT, quiz.id, teacher, { score: 90 })).rejects.toMatchObject({ statusCode: 409 });
  });

  it('menilai: skor tersimpan, feedback disanitasi, progres lesson selesai dengan skor dalam persen', async () => {
    const w = world();
    const sub = await seedAssignment(w);
    const out = await uc(w).grade(TENANT, sub.id, teacher, { score: 45, feedback: '<p>Bagus</p><script>x()</script>' });
    expect(out.submission).toMatchObject({ status: 'graded', score: 45, maxScore: 50, awaitingGrading: false });
    expect(out.submission.feedback).toBe('<p>Bagus</p>');
    expect(w.submissions.rows[0]!.gradedBy).toBe('tch-1');
    expect(w.progress.rows.find((r) => r.lessonId === 'l-task')).toMatchObject({ status: 'completed', score: 90, feedback: '<p>Bagus</p>' });
  });

  it.each([[-1], [51], [50.01]])('skor %s di luar 0..batas ditolak dan tidak mengubah apa pun', async (score) => {
    const w = world();
    const sub = await seedAssignment(w);
    await expect(uc(w).grade(TENANT, sub.id, teacher, { score })).rejects.toMatchObject({ statusCode: 400 });
    expect(w.submissions.rows[0]!.status).toBe('submitted');
    expect(w.progress.rows).toHaveLength(0);
  });

  it('batas skor (0 dan maksimal) diterima; nilai bisa dikoreksi ulang', async () => {
    const w = world();
    const sub = await seedAssignment(w);
    await expect(uc(w).grade(TENANT, sub.id, teacher, { score: 0 })).resolves.toBeTruthy();
    await expect(uc(w).grade(TENANT, sub.id, teacher, { score: 50, feedback: '' })).resolves.toBeTruthy();
    expect(w.submissions.rows[0]).toMatchObject({ score: 50, feedback: null });
  });

  it('teacher non-pengampu ditolak; submission lintas tenant tidak ditemukan', async () => {
    const w = world();
    const sub = await seedAssignment(w);
    await expect(uc(w).grade(TENANT, sub.id, stranger, { score: 10 })).rejects.toMatchObject({ statusCode: 403 });
    await expect(uc(w).detail(TENANT, sub.id, stranger)).rejects.toMatchObject({ statusCode: 403 });
    await expect(uc(w).grade('tenant-lain', sub.id, admin, { score: 10 })).rejects.toMatchObject({ statusCode: 404 });
    await expect(uc(w).grade(TENANT, 'tidak-ada', admin, { score: 10 })).rejects.toMatchObject({ statusCode: 404 });
    expect(w.submissions.rows[0]!.status).toBe('submitted');
  });

  it('auto-advance: setelah menilai, respons menunjuk tugas pending berikutnya dalam scope yang sama', async () => {
    const w = world();
    w.context.add(makeContext({ id: 'enr-2', studentId: randomUUID(), studentName: 'Dewi' }));
    w.context.add(makeContext({ id: 'enr-x', studentId: randomUUID(), classMentorIds: ['tch-2'] }));
    const first = await seedAssignment(w, 'enr-1');
    const second = await seedAssignment(w, 'enr-2');
    await seedAssignment(w, 'enr-x'); 

    expect((await uc(w).detail(TENANT, first.id, teacher)).nextSubmissionId).toBe(second.id);
    const graded = await uc(w).grade(TENANT, first.id, teacher, { score: 10 });
    expect(graded.nextSubmissionId).toBe(second.id);
    expect((await uc(w).grade(TENANT, second.id, teacher, { score: 10 })).nextSubmissionId).toBeNull();
  });

  it('detail memuat instruksi tugas, batas nilai, dan jawaban murid', async () => {
    const w = world();
    w.content.lessons.get('l-task')!.content = '<p>Kerjakan soal 1-5</p>';
    const sub = await seedAssignment(w, 'enr-1', 'Jawaban saya');
    const detail = await uc(w).detail(TENANT, sub.id, teacher);
    expect(detail.lesson).toMatchObject({ title: 'Tugas', moduleTitle: 'Bab 1', instructions: '<p>Kerjakan soal 1-5</p>', maxScore: 50 });
    expect(detail.submission.textContent).toBe('Jawaban saya');
    expect(detail.student).toEqual({ id: SID, name: 'Andi' });
  });
});

describe('Report Builder', () => {
  const rules = {
    milestone: { items: [{ lessonId: 'l-quiz', weight: 40 }, { lessonId: 'l-task', weight: 60 }] },
    pre_post: { preLessonId: 'l-quiz', postLessonId: 'l-task' },
    competency: { skills: [{ code: 'logika', name: 'Logika' }], lessonSkills: [{ lessonId: 'l-quiz', skillCodes: ['logika'] }] },
  };
  const builder = (w: ReturnType<typeof world>) => new ReportBuilderUseCase(w.deps, w.reports);
  async function graded(w: ReturnType<typeof world>) {
    await w.submissions.create({ tenantId: TENANT, enrollmentId: 'enr-1', lessonId: 'l-quiz', kind: 'quiz', attempt: 1, status: 'graded', score: 100, maxScore: 100, passed: true });
    await w.submissions.create({ tenantId: TENANT, enrollmentId: 'enr-1', lessonId: 'l-task', kind: 'assignment', attempt: 1, status: 'graded', score: 40, maxScore: 50 });
  }

  it('prioritas gaya penilaian: override enrollment > override kelas > default course', () => {
    const c = (o: object) => makeContext({ courseGradingRules: rules, ...o });
    expect(resolveGradingStyle(c({ courseGradingStyle: 'milestone' }))).toBe('milestone');
    expect(resolveGradingStyle(c({ courseGradingStyle: 'milestone', classGradingStyle: 'pre_post' }))).toBe('pre_post');
    expect(resolveGradingStyle(c({ courseGradingStyle: 'milestone', classGradingStyle: 'pre_post', enrollmentGradingStyle: 'competency' }))).toBe('competency');
    expect(resolveGradingStyle(c({ courseGradingStyle: null }))).toBeNull();
    expect(resolveGradingStyle(c({ courseGradingStyle: 'tidak-dikenal' }))).toBeNull();
    expect(resolveGradingStyle(c({ courseGradingStyle: 'milestone', classGradingStyle: 'ngawur' }))).toBe('milestone');
  });

  it('course tanpa gaya penilaian -> 409 dengan petunjuk ke Grading Rules', async () => {
    const w = world({ courseGradingStyle: null });
    await expect(builder(w).preview(TENANT, 'enr-1', teacher)).rejects.toMatchObject({ statusCode: 409, message: expect.stringContaining('Grading Rules') });
  });

  it('murid tidak boleh menyusun rapor, teacher non-pengampu juga tidak', async () => {
    const w = world({ courseGradingRules: rules });
    await expect(builder(w).preview(TENANT, 'enr-1', student)).rejects.toMatchObject({ statusCode: 403 });
    await expect(builder(w).saveDraft(TENANT, 'enr-1', stranger, {})).rejects.toMatchObject({ statusCode: 403 });
  });

  it('pratinjau menghitung dari hasil nyata, lalu draft -> terbit dengan snapshot; setelah terbit terkunci', async () => {
    const w = world({ courseGradingRules: rules });
    await graded(w);
    const preview = await builder(w).preview(TENANT, 'enr-1', teacher);
    expect(preview).toMatchObject({ gradingStyle: 'milestone', status: 'not_started', draft: { ready: true, finalScore: 88 } });

    const saved = await builder(w).saveDraft(TENANT, 'enr-1', teacher, { mentorNotes: '<p>Rajin</p><script>x</script>' });
    expect(saved.report).toMatchObject({ status: 'draft', finalScore: 88, mentorNotes: '<p>Rajin</p>' });

    const published = await builder(w).publish(TENANT, 'enr-1', teacher, {});
    expect(published.report).toMatchObject({ status: 'published', finalScore: 88 });
    expect(published.report.metadata).toMatchObject({ teacher: { name: 'Bu Guru' }, mentorNotes: '<p>Rajin</p>' });

    await expect(builder(w).saveDraft(TENANT, 'enr-1', teacher, { mentorNotes: 'ubah' })).rejects.toMatchObject({ statusCode: 409 });
    await expect(builder(w).publish(TENANT, 'enr-1', teacher, {})).rejects.toMatchObject({ statusCode: 409 });
    expect((await builder(w).preview(TENANT, 'enr-1', teacher)).status).toBe('published');
  });

  it('belum lengkap: draft boleh disimpan, penerbitan ditolak dan menyebut yang kurang', async () => {
    const w = world({ courseGradingRules: rules });
    await w.submissions.create({ tenantId: TENANT, enrollmentId: 'enr-1', lessonId: 'l-quiz', kind: 'quiz', attempt: 1, status: 'graded', score: 100, maxScore: 100, passed: true });
    const draft = await builder(w).saveDraft(TENANT, 'enr-1', teacher, {});
    expect(draft).toMatchObject({ ready: false, missing: ['"Tugas" belum dinilai'] });
    await expect(builder(w).publish(TENANT, 'enr-1', teacher, {})).rejects.toMatchObject({ statusCode: 409, message: expect.stringContaining('"Tugas" belum dinilai') });
    expect(w.reports.rows.get('enr-1')!.status).toBe('draft');
  });

  it('nilai terbaik dipakai: kuis diulang, percobaan terbaik yang dihitung', async () => {
    const w = world({ courseGradingRules: rules });
    await graded(w);
    await w.submissions.create({ tenantId: TENANT, enrollmentId: 'enr-1', lessonId: 'l-quiz', kind: 'quiz', attempt: 2, status: 'graded', score: 20, maxScore: 100, passed: false });
    expect((await builder(w).preview(TENANT, 'enr-1', teacher)).draft.finalScore).toBe(88);
  });

  it('competency: skor manual divalidasi (skill dikenal, 0-100) dan diingat antar penyimpanan', async () => {
    const w = world({ courseGradingStyle: 'competency', courseGradingRules: { competency: { skills: [{ code: 'logika', name: 'Logika' }, { code: 'tim', name: 'Kerja Tim' }], lessonSkills: [] } } });
    await expect(builder(w).saveDraft(TENANT, 'enr-1', teacher, { skillOverrides: { asing: 10 } })).rejects.toMatchObject({ statusCode: 400 });
    await expect(builder(w).saveDraft(TENANT, 'enr-1', teacher, { skillOverrides: { logika: 101 } })).rejects.toMatchObject({ statusCode: 400 });

    await builder(w).saveDraft(TENANT, 'enr-1', teacher, { skillOverrides: { logika: 80 } });
    const second = await builder(w).saveDraft(TENANT, 'enr-1', teacher, { skillOverrides: { tim: 60 } });
    expect(second).toMatchObject({ ready: true });
    expect(second.report.finalScore).toBe(70);
    expect(w.reports.rows.get('enr-1')!.metadata.skillOverrides).toEqual({ logika: 80, tim: 60 });
  });

  it('skor skill manual pada gaya non-competency ditolak', async () => {
    const w = world({ courseGradingRules: rules });
    await expect(builder(w).saveDraft(TENANT, 'enr-1', teacher, { skillOverrides: { logika: 50 } })).rejects.toMatchObject({ statusCode: 400 });
  });

  it('override kelas mengganti gaya yang dipakai rapor', async () => {
    const w = world({ courseGradingRules: rules, classGradingStyle: 'pre_post' });
    await graded(w);
    const preview = await builder(w).preview(TENANT, 'enr-1', admin);
    expect(preview.gradingStyle).toBe('pre_post');
    expect(preview.draft.metadata).toMatchObject({ pre: { score: 100 }, post: { score: 80 }, delta: -20 });
  });
});

describe('Kirim pesan ke murid', () => {
  it('mengirim email berisi teks yang di-escape dan nama pengirim; subjek default dipakai bila kosong', async () => {
    const w = world();
    w.context.scopeRows = [row({ studentId: SID, studentName: 'Andi <b>', studentEmail: 'andi@test.id' })];
    const send = vi.fn().mockResolvedValue(undefined);
    const out = await new SendStudentMessageUseCase(w.context, { send }).execute(TENANT, SID, teacher, { message: 'Halo <script>alert(1)</script>\nSemangat!' });

    expect(out).toEqual({ studentId: SID, sentTo: 'andi@test.id' });
    const mail = send.mock.calls[0]![0];
    expect(mail).toMatchObject({ to: 'andi@test.id', subject: 'Pesan dari Bu Guru' });
    expect(mail.html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;<br>Semangat!');
    expect(mail.html).toContain('Andi &lt;b&gt;');
    expect(mail.html).not.toContain('<script>');
  });

  it('murid di luar scope -> 404 dan email tidak terkirim', async () => {
    const w = world();
    w.context.scopeRows = [row({ studentId: 'murid-lain' })];
    const send = vi.fn();
    await expect(new SendStudentMessageUseCase(w.context, { send }).execute(TENANT, SID, teacher, { message: 'x' })).rejects.toMatchObject({ statusCode: 404 });
    expect(send).not.toHaveBeenCalled();
  });
});
