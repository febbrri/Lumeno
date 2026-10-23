import { describe, expect, it, vi } from 'vitest';
import { AppError } from '@/domain/errors';
import { CurriculumCourseUseCase } from '@/application/use-cases/CurriculumCourseUseCase';
import { SyllabusBuilderUseCase, normalizeQuiz, normalizeAssignment } from '@/application/use-cases/SyllabusBuilderUseCase';
import { GradingRulesUseCase } from '@/application/use-cases/GradingRulesUseCase';
import { GradingOverrideUseCase } from '@/application/use-cases/GradingOverrideUseCase';
import type { Actor } from '@/application/services/LearningAccess';
import { FakeContentGateway, FakeCurriculumStore, FakeFileStorage, TENANT } from '../helpers/fakeLearning';

const curriculum: Actor = { id: 'cur-1', role: 'curriculum' };
const teacher: Actor = { id: 'tch-1', role: 'teacher' };
const admin: Actor = { id: 'adm-1', role: 'tenant_admin' };

function setup() {
  const store = new FakeCurriculumStore();
  const content = new FakeContentGateway().seed();
  const files = new FakeFileStorage();
  const entitlements = { assertWithinQuota: vi.fn().mockResolvedValue(undefined) };
  const course = store.add({ strapiCourseId: 'strapi-1' });
  return {
    store, content, files, entitlements, course,
    courses: new CurriculumCourseUseCase(store, content, entitlements),
    syllabus: new SyllabusBuilderUseCase(store, content, files),
    grading: new GradingRulesUseCase(store, content),
  };
}

describe('Course Library & General Info', () => {
  it('teacher hanya melihat course yang ia ampu; admin/curriculum melihat semua', async () => {
    const s = setup();
    const other = s.store.add({ name: 'Fisika' });
    s.store.assigned['tch-1'] = [other.id];

    expect((await s.courses.list({ tenantId: TENANT }, teacher)).items.map((c) => c.name)).toEqual(['Fisika']);
    expect((await s.courses.list({ tenantId: TENANT }, curriculum)).items).toHaveLength(2);
    expect((await s.courses.list({ tenantId: TENANT }, admin)).pagination).toMatchObject({ totalItems: 2, totalPages: 1, page: 1 });
    s.store.assigned['tch-1'] = [];
    expect((await s.courses.list({ tenantId: TENANT }, teacher)).items).toEqual([]);
  });

  it('membuat course: kuota dicek lebih dulu (gagal = tidak menyentuh CMS), hasilnya draft', async () => {
    const s = setup();
    s.entitlements.assertWithinQuota.mockRejectedValueOnce(new AppError('Kuota habis', 403));
    await expect(s.courses.create({ tenantId: TENANT, name: 'Baru' })).rejects.toMatchObject({ statusCode: 403 });
    expect(s.content.calls).not.toContain('createCourse');
    expect(s.store.courses.size).toBe(1);

    const created = await s.courses.create({ tenantId: TENANT, name: 'Baru', learningType: 'free_roam' });
    expect(s.entitlements.assertWithinQuota).toHaveBeenLastCalledWith(TENANT, 'MAX_COURSES', 2, expect.any(String));
    expect(created).toMatchObject({ name: 'Baru', status: 'draft', learningType: 'free_roam', totalLessons: 0 });
  });

  it('DB gagal setelah CMS berhasil -> course di CMS dihapus kembali (tidak ada yatim) dan error asli diteruskan', async () => {
    const s = setup();
    s.store.failCreate = true;
    await expect(s.courses.create({ tenantId: TENANT, name: 'Gagal' })).rejects.toThrow('DB error');
    const created = s.content.calls.find((c) => c === 'createCourse');
    expect(created).toBeDefined();
    expect(s.content.calls.some((c) => c.startsWith('deleteCourse:strapi-new-'))).toBe(true);
    expect([...s.content.courses.keys()].filter((k) => k.startsWith('strapi-new-'))).toEqual([]);
  });

  it('detail: teacher non-pengampu ditolak; total lesson tersinkron dari CMS; course lintas tenant -> 404', async () => {
    const s = setup();
    s.course.totalLessons = 99;
    await expect(s.courses.get(TENANT, s.course.id, teacher)).rejects.toMatchObject({ statusCode: 403 });
    const detail = await s.courses.get(TENANT, s.course.id, curriculum);
    expect(detail.course.totalLessons).toBe(4);
    expect(s.store.courses.get(s.course.id)!.totalLessons).toBe(4);
    expect(detail).toMatchObject({ description: 'Deskripsi', syllabusStatus: 'available', publishBlockers: [] });

    s.store.assigned['tch-1'] = [s.course.id];
    await expect(s.courses.get(TENANT, s.course.id, teacher)).resolves.toBeTruthy();
    await expect(s.courses.get('tenant-lain', s.course.id, admin)).rejects.toMatchObject({ statusCode: 404 });
    await expect(s.courses.get(TENANT, 'tidak-ada', admin)).rejects.toMatchObject({ statusCode: 404 });
  });

  it('CMS mati: detail tetap terbuka dengan status jelas, tanpa menimpa total lesson', async () => {
    const s = setup();
    s.content.unavailable = true;
    const detail = await s.courses.get(TENANT, s.course.id, curriculum);
    expect(detail).toMatchObject({ syllabusStatus: 'unavailable', syllabus: null, description: null });
    expect(detail.course.totalLessons).toBe(4);
    expect(detail.publishBlockers.length).toBeGreaterThan(0);
  });

  it('update info: CMS hanya dipanggil bila nama/deskripsi berubah', async () => {
    const s = setup();
    await s.courses.updateInfo(TENANT, s.course.id, { thumbnailUrl: 'https://x/y.png', learningType: 'free_roam' });
    expect(s.content.calls.some((c) => c.startsWith('updateCourse'))).toBe(false);
    const renamed = await s.courses.updateInfo(TENANT, s.course.id, { name: 'Nama Baru', description: 'Desk' });
    expect(s.content.calls).toContain('updateCourse:strapi-1');
    expect(renamed).toMatchObject({ name: 'Nama Baru', learningType: 'free_roam', thumbnailUrl: 'https://x/y.png' });
    expect(s.content.courses.get('strapi-1')).toMatchObject({ name: 'Nama Baru', description: 'Desk' });
  });
});

describe('Publikasi course', () => {
  it('syarat: punya lesson; aturan penilaian tidak boleh merujuk lesson yang hilang', async () => {
    const empty = setup();
    empty.content.courses.get('strapi-1')!.syllabus = { modules: [], totalLessons: 0 };
    await expect(empty.courses.setStatus(TENANT, empty.course.id, 'published')).rejects.toMatchObject({ statusCode: 409, message: expect.stringContaining('belum punya lesson') });

    const broken = setup();
    broken.store.courses.get(broken.course.id)!.gradingStyle = 'milestone';
    broken.store.courses.get(broken.course.id)!.gradingRules = { milestone: { items: [{ lessonId: 'lesson-hilang', weight: 100 }] } };
    await expect(broken.courses.setStatus(TENANT, broken.course.id, 'published')).rejects.toMatchObject({ statusCode: 409, message: expect.stringContaining('aturan penilaian') });
  });

  it('berhasil publish & unpublish; mengulang status yang sama tidak menyentuh CMS', async () => {
    const s = setup();
    expect((await s.courses.setStatus(TENANT, s.course.id, 'published')).status).toBe('published');
    const reads = vi.spyOn(s.content, 'getCourseWithSyllabus');
    expect((await s.courses.setStatus(TENANT, s.course.id, 'published')).status).toBe('published');
    expect(reads).not.toHaveBeenCalled();
    expect((await s.courses.setStatus(TENANT, s.course.id, 'draft')).status).toBe('draft');
  });

  it('CMS tidak tersedia saat publish -> 503 (tidak boleh publish tanpa bisa memeriksa isi)', async () => {
    const s = setup();
    s.content.unavailable = true;
    await expect(s.courses.setStatus(TENANT, s.course.id, 'published')).rejects.toMatchObject({ statusCode: 503 });
    expect(s.store.courses.get(s.course.id)!.status).toBe('draft');
  });
});

describe('Usage Monitor', () => {
  it('menandai kelas dengan override gaya penilaian dan menjumlahkan murid aktif (termasuk privat)', async () => {
    const s = setup();
    s.store.courses.get(s.course.id)!.gradingStyle = 'milestone';
    s.store.usage = {
      individualEnrollments: 2,
      classes: [
        { classId: 'a', className: 'A', status: 'active', mentorNames: ['Bu Guru'], activeStudents: 10, gradingStyle: null },
        { classId: 'b', className: 'B', status: 'active', mentorNames: [], activeStudents: 5, gradingStyle: 'milestone' },
        { classId: 'c', className: 'C', status: 'completed', mentorNames: [], activeStudents: 0, gradingStyle: 'competency' },
      ],
    };
    const usage = await s.courses.usage(TENANT, s.course.id);
    expect(usage.classes.map((c) => [c.className, c.gradingStyle, c.hasGradingOverride])).toEqual([['A', 'milestone', false], ['B', 'milestone', false], ['C', 'competency', true]]);
    expect(usage.totals).toEqual({ classes: 3, overrides: 1, activeStudents: 17 });
  });
});

describe('Syllabus builder', () => {
  const layout = (...mods: Array<[string, string[]]>) => ({ modules: mods.map(([moduleId, lessonIds]) => ({ moduleId, lessonIds })) });
  const writes = (s: ReturnType<typeof setup>) => s.content.calls.filter((c) => /^(updateModule|updateLesson)/.test(c));

  it('bab baru ditaruh di urutan terakhir; ganti nama bab; bab asing -> 404', async () => {
    const s = setup();
    const created = await s.syllabus.addModule(TENANT, s.course.id, '  Bab 3  ');
    expect(created).toMatchObject({ title: 'Bab 3', order: 2 });
    await expect(s.syllabus.renameModule(TENANT, s.course.id, created.id, 'Bab Tiga')).resolves.toMatchObject({ title: 'Bab Tiga' });
    await expect(s.syllabus.renameModule(TENANT, s.course.id, 'bab-asing', 'x')).rejects.toMatchObject({ statusCode: 404 });
  });

  it('lesson baru diberi urutan terakhir di babnya dan total lesson course diperbarui', async () => {
    const s = setup();
    const lesson = await s.syllabus.addLesson(TENANT, s.course.id, 'm1', { title: ' Bacaan ', lessonType: 'text', content: '<p>x</p><script>y</script>' });
    expect(lesson).toMatchObject({ order: 3, title: 'Bacaan', moduleId: 'm1' });
    expect(s.store.courses.get(s.course.id)!.totalLessons).toBe(5);
    expect(s.content.lessons.get(lesson.id)!.content).toBe('<p>x</p>');
    await expect(s.syllabus.addLesson(TENANT, s.course.id, 'bab-asing', { title: 'x' })).rejects.toMatchObject({ statusCode: 404 });
  });

  it('lesson kuis/tugas baru otomatis diberi konfigurasi bawaan', async () => {
    const s = setup();
    const quiz = await s.syllabus.addLesson(TENANT, s.course.id, 'm1', { title: 'K', lessonType: 'quiz' });
    expect(s.content.lessons.get(quiz.id)!.quiz).toEqual({ passingScore: 70, questions: [] });
    const task = await s.syllabus.addLesson(TENANT, s.course.id, 'm1', { title: 'T', lessonType: 'assignment' });
    expect(s.content.lessons.get(task.id)!.assignment).toEqual({ maxScore: 100, submissionTypes: ['file', 'text', 'url'] });
  });

  it('lampiran file: kunci harus valid dan file benar-benar ada; URL diturunkan oleh server, bukan dari klien', async () => {
    const s = setup();
    const key = '8d6e2f3a-1b4c-4d5e-9f60-718293a4b5c6.pdf';
    await expect(s.syllabus.addLesson(TENANT, s.course.id, 'm1', { title: 'F', lessonType: 'file', fileKey: key })).rejects.toMatchObject({ statusCode: 400 });
    await expect(s.syllabus.addLesson(TENANT, s.course.id, 'm1', { title: 'F', lessonType: 'file', fileKey: '../../etc/passwd' })).rejects.toMatchObject({ statusCode: 400 });
    s.files.add(TENANT, 'materials', key);
    const ok = await s.syllabus.addLesson(TENANT, s.course.id, 'm1', { title: 'F', lessonType: 'file', fileKey: key, fileName: ' Modul.pdf ' });
    expect(s.content.lessons.get(ok.id)).toMatchObject({ fileUrl: `/api/tenants/${TENANT}/files/materials/${key}`, fileName: 'Modul.pdf' });
    await s.syllabus.updateLesson(TENANT, s.course.id, ok.id, { fileKey: null });
    expect(s.content.lessons.get(ok.id)).toMatchObject({ fileUrl: null, fileName: null });
  });

  it('URL video harus http(s)', async () => {
    const s = setup();
    await expect(s.syllabus.addLesson(TENANT, s.course.id, 'm1', { title: 'V', lessonType: 'video', videoUrl: 'javascript:x' })).rejects.toMatchObject({ statusCode: 400 });
    await expect(s.syllabus.addLesson(TENANT, s.course.id, 'm1', { title: 'V', lessonType: 'video', videoUrl: 'https://youtu.be/x' })).resolves.toBeTruthy();
  });

  it('editor lesson memuat kunci jawaban dan bab asalnya', async () => {
    const s = setup();
    const lesson = await s.syllabus.getLesson(TENANT, s.course.id, 'l-quiz');
    expect(lesson).toMatchObject({ moduleId: 'm1', moduleTitle: 'Bab 1' });
    expect(lesson.quiz!.questions[0]!.options.some((o) => o.correct)).toBe(true);
    await expect(s.syllabus.getLesson(TENANT, s.course.id, 'l-asing')).rejects.toMatchObject({ statusCode: 404 });
  });

  describe('reorder (drag-and-drop)', () => {
    it('urutan yang sama persis -> tidak ada satu pun penulisan ke CMS', async () => {
      const s = setup();
      await s.syllabus.reorder(TENANT, s.course.id, layout(['m1', ['l-text', 'l-quiz', 'l-task']], ['m2', ['l-last']]));
      expect(writes(s)).toEqual([]);
    });

    it('menukar bab: kedua bab diperbarui urutannya, lesson tidak disentuh', async () => {
      const s = setup();
      const out = await s.syllabus.reorder(TENANT, s.course.id, layout(['m2', ['l-last']], ['m1', ['l-text', 'l-quiz', 'l-task']]));
      expect(writes(s).filter((c) => c.startsWith('updateModule')).length).toBe(2);
      expect(writes(s).filter((c) => c.startsWith('updateLesson'))).toEqual([]);
      expect(out.syllabus.modules.map((m) => m.id)).toEqual(['m2', 'm1']);
    });

    it('memindah lesson antar bab: hanya lesson yang pindah/berubah urutan yang ditulis', async () => {
      const s = setup();
      const out = await s.syllabus.reorder(TENANT, s.course.id, layout(['m1', ['l-text', 'l-quiz', 'l-task', 'l-last']], ['m2', []]));
      expect(writes(s)).toEqual(['updateLesson:l-last:{"order":3,"moduleId":"m1"}']);
      expect(out.syllabus.modules[0]!.lessons.map((l) => l.id)).toEqual(['l-text', 'l-quiz', 'l-task', 'l-last']);
      expect(out.syllabus.modules[1]!.lessons).toEqual([]);
    });

    it('mengurutkan ulang dalam satu bab hanya menulis lesson yang indeksnya berubah', async () => {
      const s = setup();
      await s.syllabus.reorder(TENANT, s.course.id, layout(['m1', ['l-quiz', 'l-text', 'l-task']], ['m2', ['l-last']]));
      expect(writes(s).sort()).toEqual(['updateLesson:l-quiz:{"order":0}', 'updateLesson:l-text:{"order":1}']);
    });

    it.each([
      ['lesson terlewat', layout(['m1', ['l-text', 'l-quiz']], ['m2', ['l-last']]), 'terlewat'],
      ['bab terlewat', layout(['m1', ['l-text', 'l-quiz', 'l-task', 'l-last']]), 'terlewat'],
      ['lesson ganda', layout(['m1', ['l-text', 'l-text', 'l-quiz', 'l-task']], ['m2', ['l-last']]), 'lebih dari sekali'],
      ['lesson asing', layout(['m1', ['l-text', 'l-quiz', 'l-task', 'asing']], ['m2', ['l-last']]), 'tidak ada'],
      ['bab asing', layout(['m1', ['l-text', 'l-quiz', 'l-task']], ['m2', ['l-last']], ['m9', []]), 'tidak ada'],
    ])('menolak layout tidak valid: %s -> 400 dan CMS tidak disentuh', async (_label, bad, fragment) => {
      const s = setup();
      await expect(s.syllabus.reorder(TENANT, s.course.id, bad)).rejects.toMatchObject({ statusCode: 400, message: expect.stringContaining(fragment) });
      expect(writes(s)).toEqual([]);
    });
  });

  describe('penghapusan & perubahan berisiko', () => {
    it('lesson/bab dengan aktivitas murid tidak bisa dihapus', async () => {
      const s = setup();
      s.store.learnerActivity = true;
      await expect(s.syllabus.removeLesson(TENANT, s.course.id, 'l-text')).rejects.toMatchObject({ statusCode: 409 });
      await expect(s.syllabus.removeModule(TENANT, s.course.id, 'm1')).rejects.toMatchObject({ statusCode: 409 });
      expect(s.content.calls.some((c) => c.startsWith('delete'))).toBe(false);
    });

    it('lesson yang dipakai aturan penilaian (preset mana pun) tidak bisa dihapus', async () => {
      const s = setup();
      s.store.courses.get(s.course.id)!.gradingRules = { competency: { skills: [], lessonSkills: [{ lessonId: 'l-task', skillCodes: [] }] } };
      await expect(s.syllabus.removeLesson(TENANT, s.course.id, 'l-task')).rejects.toMatchObject({ statusCode: 409, message: expect.stringContaining('aturan penilaian') });
      await expect(s.syllabus.removeModule(TENANT, s.course.id, 'm1')).rejects.toMatchObject({ statusCode: 409 });
      await expect(s.syllabus.removeLesson(TENANT, s.course.id, 'l-text')).resolves.toBeUndefined();
    });

    it('hapus bab: seluruh lesson di dalamnya dihapus lebih dulu, total lesson tersinkron', async () => {
      const s = setup();
      const out = await s.syllabus.removeModule(TENANT, s.course.id, 'm1');
      expect(out.removedLessons).toBe(3);
      expect(s.content.calls.filter((c) => c.startsWith('delete'))).toEqual(['deleteLesson:l-text', 'deleteLesson:l-quiz', 'deleteLesson:l-task', 'deleteModule:m1']);
      expect(s.store.courses.get(s.course.id)!.totalLessons).toBe(1);
    });

    it('tipe lesson tidak boleh diubah bila sudah dikerjakan murid; edit isi tetap boleh', async () => {
      const s = setup();
      s.store.learnerActivity = true;
      await expect(s.syllabus.updateLesson(TENANT, s.course.id, 'l-quiz', { lessonType: 'text' })).rejects.toMatchObject({ statusCode: 409 });
      await expect(s.syllabus.updateLesson(TENANT, s.course.id, 'l-quiz', { title: 'Judul Baru', lessonType: 'quiz' })).resolves.toBeTruthy();
      s.store.learnerActivity = false;
      await expect(s.syllabus.updateLesson(TENANT, s.course.id, 'l-quiz', { lessonType: 'text' })).resolves.toBeTruthy();
    });
  });

  it('CMS mati -> semua operasi silabus 503 dengan pesan yang jelas', async () => {
    const s = setup();
    s.content.unavailable = true;
    for (const op of [() => s.syllabus.getSyllabus(TENANT, s.course.id), () => s.syllabus.addModule(TENANT, s.course.id, 'x'), () => s.syllabus.reorder(TENANT, s.course.id, layout())]) {
      await expect(op()).rejects.toMatchObject({ statusCode: 503 });
    }
  });

  it('konten course terdaftar untuk tenant lain di CMS -> 409; tidak ada di CMS -> 404', async () => {
    const s = setup();
    s.content.courses.get('strapi-1')!.tenantId = 'tenant-lain';
    await expect(s.syllabus.getSyllabus(TENANT, s.course.id)).rejects.toMatchObject({ statusCode: 409 });
    s.content.courses.delete('strapi-1');
    await expect(s.syllabus.getSyllabus(TENANT, s.course.id)).rejects.toMatchObject({ statusCode: 404 });
  });
});

describe('Normalisasi kuis & tugas', () => {
  const q = (o: object = {}) => ({ text: 'Soal', options: [{ text: 'A', correct: true }, { text: 'B', correct: false }], ...o });

  it('membuat id unik walau klien mengirim id ganda / tidak aman, dan menjaga id valid yang unik', () => {
    const quiz = normalizeQuiz({ questions: [
      q({ id: 'soal-1', options: [{ id: 'x', text: 'A', correct: true }, { id: 'x', text: 'B', correct: false }] }),
      q({ id: 'soal-1' }),
      q({ id: '<script>' }),
    ] });
    expect(quiz.questions.map((x) => x.id)).toEqual(['soal-1', 'q2', 'q3']);
    expect(quiz.questions[0]!.options.map((o) => o.id)).toEqual(['x', 'o2']);
    expect(quiz.passingScore).toBe(70);
  });

  it.each([
    ['tanpa jawaban benar', { questions: [q({ options: [{ text: 'A', correct: false }, { text: 'B', correct: false }] })] }, /jawaban benar/],
    ['hanya 1 pilihan', { questions: [q({ options: [{ text: 'A', correct: true }] })] }, /2 pilihan/],
    ['11 pilihan', { questions: [q({ options: Array.from({ length: 11 }, (_, i) => ({ text: `o${i}`, correct: i === 0 })) })] }, /maksimal 10/],
    ['soal kosong', { questions: [q({ text: '   ' })] }, /tidak boleh kosong/],
    ['pilihan kosong', { questions: [q({ options: [{ text: ' ', correct: true }, { text: 'B', correct: false }] })] }, /tidak boleh kosong/],
    ['101 soal', { questions: Array.from({ length: 101 }, () => q()) }, /maksimal 100/],
  ])('menolak kuis: %s', (_label, input, pattern) => {
    expect(() => normalizeQuiz(input as never)).toThrow(pattern);
  });

  it('kuis tanpa soal boleh disimpan (draft); penjelasan kosong menjadi null; teks dipangkas', () => {
    expect(normalizeQuiz({ questions: [] })).toEqual({ passingScore: 70, questions: [] });
    const quiz = normalizeQuiz({ passingScore: 55, questions: [q({ text: '  Soal  ', explanation: '   ' })] });
    expect(quiz).toMatchObject({ passingScore: 55, questions: [{ text: 'Soal', explanation: null }] });
  });

  it('tugas: jenis pengumpulan dideduplikasi, default semua jenis', () => {
    expect(normalizeAssignment({})).toEqual({ maxScore: 100, submissionTypes: ['file', 'text', 'url'] });
    expect(normalizeAssignment({ maxScore: 20, submissionTypes: ['url', 'url', 'text'] })).toEqual({ maxScore: 20, submissionTypes: ['url', 'text'] });
  });
});

describe('Grading Rules', () => {
  const set = (s: ReturnType<typeof setup>, input: Parameters<GradingRulesUseCase['set']>[2]) => s.grading.set(TENANT, s.course.id, input);

  it('milestone/portfolio: total 100%, tidak ada duplikat, hanya kuis/tugas, minimal satu', async () => {
    const s = setup();
    const items = (...x: Array<[string, number]>) => ({ preset: 'milestone' as const, rules: { items: x.map(([lessonId, weight]) => ({ lessonId, weight })) } });
    await expect(set(s, items())).rejects.toMatchObject({ statusCode: 400, message: expect.stringContaining('Minimal satu') });
    await expect(set(s, items(['l-quiz', 60], ['l-task', 39]))).rejects.toMatchObject({ message: expect.stringContaining('99%') });
    await expect(set(s, items(['l-quiz', 50], ['l-quiz', 50]))).rejects.toMatchObject({ message: expect.stringContaining('lebih dari sekali') });
    await expect(set(s, items(['l-text', 100]))).rejects.toMatchObject({ message: expect.stringContaining('bukan kuis/tugas') });
    await expect(set(s, items(['l-asing', 100]))).rejects.toMatchObject({ statusCode: 400 });
    expect(s.store.courses.get(s.course.id)!.gradingRules).toEqual({});

    const ok = await set(s, items(['l-quiz', 33.33], ['l-task', 66.67]));
    expect(ok.activePreset).toBe('milestone');
    expect((await set(s, { preset: 'portfolio', rules: { items: [{ lessonId: 'l-task', weight: 100 }] } })).activePreset).toBe('portfolio');
  });

  it('menyimpan preset baru tidak menghapus preset lain; preset aktif berpindah', async () => {
    const s = setup();
    await set(s, { preset: 'milestone', rules: { items: [{ lessonId: 'l-quiz', weight: 100 }] } });
    const out = await set(s, { preset: 'pre_post', rules: { preLessonId: 'l-quiz', postLessonId: 'l-task' } });
    expect(out.activePreset).toBe('pre_post');
    expect(out.rules).toMatchObject({ milestone: { items: [{ lessonId: 'l-quiz', weight: 100 }] }, pre_post: { preLessonId: 'l-quiz', postLessonId: 'l-task' } });
  });

  it('pre/post harus dua lesson berbeda dan keduanya kuis/tugas', async () => {
    const s = setup();
    await expect(set(s, { preset: 'pre_post', rules: { preLessonId: 'l-quiz', postLessonId: 'l-quiz' } })).rejects.toMatchObject({ message: expect.stringContaining('berbeda') });
    await expect(set(s, { preset: 'pre_post', rules: { preLessonId: 'l-text', postLessonId: 'l-task' } })).rejects.toMatchObject({ statusCode: 400 });
  });

  it.each([
    ['tanpa skill', { skills: [], lessonSkills: [] }, 'Minimal satu skill'],
    ['kode kembar', { skills: [{ code: 'a', name: 'A' }, { code: 'a', name: 'B' }], lessonSkills: [] }, 'kembar'],
    ['kode tidak valid', { skills: [{ code: 'Huruf Besar', name: 'A' }], lessonSkills: [] }, 'huruf kecil'],
    ['skill belum didefinisikan', { skills: [{ code: 'a', name: 'A' }], lessonSkills: [{ lessonId: 'l-quiz', skillCodes: ['b'] }] }, 'belum didefinisikan'],
    ['lesson dipetakan dua kali', { skills: [{ code: 'a', name: 'A' }], lessonSkills: [{ lessonId: 'l-quiz', skillCodes: ['a'] }, { lessonId: 'l-quiz', skillCodes: ['a'] }] }, 'hanya boleh muncul sekali'],
    ['lesson non-penilaian', { skills: [{ code: 'a', name: 'A' }], lessonSkills: [{ lessonId: 'l-text', skillCodes: ['a'] }] }, 'bukan kuis/tugas'],
  ])('competency ditolak: %s', async (_label, rules, fragment) => {
    const s = setup();
    await expect(set(s, { preset: 'competency', rules })).rejects.toMatchObject({ statusCode: 400, message: expect.stringContaining(fragment) });
  });

  it('competency valid tersimpan (kode skill dedup per lesson)', async () => {
    const s = setup();
    const out = await set(s, { preset: 'competency', rules: { skills: [{ code: 'logika', name: ' Logika ' }], lessonSkills: [{ lessonId: 'l-quiz', skillCodes: ['logika', 'logika'] }] } });
    expect(out.rules.competency).toEqual({ skills: [{ code: 'logika', name: 'Logika' }], lessonSkills: [{ lessonId: 'l-quiz', skillCodes: ['logika'] }] });
  });

  it('CMS mati -> 503 (tidak bisa memvalidasi lesson); GET menampilkan daftar lesson yang dapat dinilai', async () => {
    const s = setup();
    const read = await s.grading.get(TENANT, s.course.id);
    expect(read.assessableLessons.map((l) => [l.title, l.lessonType])).toEqual([['Kuis', 'quiz'], ['Tugas', 'assignment']]);
    expect(read.presets.map((p) => p.preset)).toEqual(['milestone', 'portfolio', 'pre_post', 'competency']);

    s.content.unavailable = true;
    await expect(set(s, { preset: 'milestone', rules: { items: [{ lessonId: 'l-quiz', weight: 100 }] } })).rejects.toMatchObject({ statusCode: 503 });
    expect((await s.grading.get(TENANT, s.course.id)).syllabusStatus).toBe('unavailable');
  });
});

describe('Override gaya penilaian (kelas & enrollment)', () => {
  function overrides() {
    const s = setup();
    const calls: string[] = [];
    const klass = { id: 'class-1', tenantId: TENANT, courseId: s.course.id };
    const useCase = new GradingOverrideUseCase(
      { findById: async (id) => (id === 'class-1' ? (klass as never) : null) },
      { findById: async (id) => (id === 'enr-1' ? { id, tenantId: TENANT, courseId: s.course.id } : id === 'enr-lepas' ? { id, tenantId: TENANT, courseId: null } : null) },
      s.store,
      { setClassStyle: async (id, style) => { calls.push(`class:${id}:${style}`); }, setEnrollmentStyle: async (id, style) => { calls.push(`enr:${id}:${style}`); } }
    );
    return { ...s, useCase, calls };
  }

  it('hanya gaya yang aturannya sudah diisi di course yang boleh dipilih', async () => {
    const o = overrides();
    await expect(o.useCase.setForClass(TENANT, 'class-1', 'competency')).rejects.toMatchObject({ statusCode: 409, message: expect.stringContaining('Grading Rules') });
    expect(o.calls).toEqual([]);

    o.store.courses.get(o.course.id)!.gradingRules = { milestone: { items: [{ lessonId: 'l-quiz', weight: 100 }] }, competency: { skills: [], lessonSkills: [] } };
    await expect(o.useCase.setForClass(TENANT, 'class-1', 'competency')).rejects.toMatchObject({ statusCode: 409 });
    await expect(o.useCase.setForClass(TENANT, 'class-1', 'milestone')).resolves.toEqual({ classId: 'class-1', gradingStyle: 'milestone' });
    expect(o.calls).toEqual(['class:class-1:milestone']);
  });

  it('null mengembalikan ke default course tanpa perlu aturan; enrollment berlaku sama', async () => {
    const o = overrides();
    await expect(o.useCase.setForClass(TENANT, 'class-1', null)).resolves.toMatchObject({ gradingStyle: null });
    o.store.courses.get(o.course.id)!.gradingRules = { pre_post: { preLessonId: 'a', postLessonId: 'b' } };
    await expect(o.useCase.setForEnrollment(TENANT, 'enr-1', 'pre_post')).resolves.toMatchObject({ enrollmentId: 'enr-1' });
    expect(o.calls).toEqual(['class:class-1:null', 'enr:enr-1:pre_post']);
  });

  it('kelas/enrollment tidak ada, lintas tenant, atau belum punya course -> ditolak', async () => {
    const o = overrides();
    await expect(o.useCase.setForClass(TENANT, 'tidak-ada', null)).rejects.toMatchObject({ statusCode: 404 });
    await expect(o.useCase.setForClass('tenant-lain', 'class-1', null)).rejects.toMatchObject({ statusCode: 404 });
    await expect(o.useCase.setForEnrollment(TENANT, 'tidak-ada', null)).rejects.toMatchObject({ statusCode: 404 });
    await expect(o.useCase.setForEnrollment('tenant-lain', 'enr-1', null)).rejects.toMatchObject({ statusCode: 404 });
    await expect(o.useCase.setForEnrollment(TENANT, 'enr-lepas', 'milestone')).rejects.toMatchObject({ statusCode: 409 });
    expect(o.calls).toEqual([]);
  });
});
