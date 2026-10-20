import { afterAll, describe, expect, it } from 'vitest';
import { randomUUID } from 'crypto';
import { StrapiContentClient } from '@/infrastructure/strapi/StrapiContentClient';

const url = process.env.TEST_STRAPI_URL;
const token = process.env.TEST_STRAPI_TOKEN;

describe.skipIf(!url || !token)('Kontrak StrapiContentClient dengan Strapi nyata', () => {
  const client = new StrapiContentClient({ baseUrl: url ?? 'http://localhost:1337', apiToken: token, cacheTtlMs: 0 });
  const tenantId = `uji-${randomUUID().slice(0, 8)}`;
  const created: { course?: string | undefined } = {};
  const s: Record<string, string> = {};

  afterAll(async () => {
    if (created.course) await client.deleteCourse(created.course).catch(() => undefined);
  });

  it('membuat course: id dokumen terbaca dan tersimpan tanpa memicu hook pendaftaran ke server Lumeno', async () => {
    const course = await client.createCourse({ tenantId, name: 'Kontrak Uji', description: 'Deskripsi' });
    created.course = course.id;
    expect(course).toMatchObject({ name: 'Kontrak Uji', description: 'Deskripsi', tenantId });
    expect(course.id).toMatch(/^[a-z0-9]{10,}$/);

    expect(await client.getCourse(course.id)).toEqual(course);
    expect(await client.getCourse('tidak-ada-di-strapi')).toBeNull();
  });

  it('membangun silabus: relasi { set: [id] } benar, dan populate+sort menghasilkan urutan yang tepat', async () => {
    const m1 = await client.createModule(created.course!, { title: 'Bab 1', order: 0 });
    const m2 = await client.createModule(created.course!, { title: 'Bab 2', order: 1 });
    s.m1 = m1.id; s.m2 = m2.id;

    const text = await client.createLesson(m1.id, { title: 'Pengantar', order: 0, lessonType: 'text', content: '<p>Halo</p>' }, tenantId);
    const quiz = await client.createLesson(m1.id, {
      title: 'Kuis', order: 1, lessonType: 'quiz',
      quiz: { passingScore: 70, questions: [{ id: 'q1', text: '1+1', explanation: null, options: [{ id: 'a', text: '2', correct: true }, { id: 'b', text: '3', correct: false }] }] },
    }, tenantId);
    const task = await client.createLesson(m2.id, { title: 'Tugas', order: 0, lessonType: 'assignment', assignment: { maxScore: 50, submissionTypes: ['text', 'url'] } }, tenantId);
    Object.assign(s, { text: text.id, quiz: quiz.id, task: task.id });

    const syllabus = await client.getCourseWithSyllabus(created.course!);
    expect(syllabus!.syllabus.totalLessons).toBe(3);
    expect(syllabus!.syllabus.modules.map((m) => [m.title, m.order, m.lessons.map((l) => [l.title, l.lessonType])])).toEqual([
      ['Bab 1', 0, [['Pengantar', 'text'], ['Kuis', 'quiz']]],
      ['Bab 2', 1, [['Tugas', 'assignment']]],
    ]);
  });

  it('getLesson memuat isi, JSON kuis dan tugas dengan utuh (round-trip JSON)', async () => {
    const quiz = await client.getLesson(s.quiz!);
    expect(quiz!.quiz).toEqual({
      passingScore: 70,
      questions: [{ id: 'q1', text: '1+1', explanation: null, options: [{ id: 'a', text: '2', correct: true }, { id: 'b', text: '3', correct: false }] }],
    });
    expect((await client.getLesson(s.text!))!.content).toBe('<p>Halo</p>');
    expect((await client.getLesson(s.task!))!.assignment).toEqual({ maxScore: 50, submissionTypes: ['text', 'url'] });
    expect(await client.getLesson('tidak-ada')).toBeNull();
  });

  it('memindahkan lesson antar bab dan menukar urutan bab', async () => {
    await client.updateLesson(s.task!, { moduleId: s.m1!, order: 2 });
    await client.updateModule(s.m1!, { order: 5 });
    await client.updateModule(s.m2!, { order: 0 });

    const syllabus = await client.getCourseWithSyllabus(created.course!);
    expect(syllabus!.syllabus.modules.map((m) => [m.title, m.lessons.map((l) => l.title)])).toEqual([
      ['Bab 2', []],
      ['Bab 1', ['Pengantar', 'Kuis', 'Tugas']],
    ]);
  });

  it('update parsial: field yang tidak dikirim tidak ikut berubah; null mengosongkan field', async () => {
    await client.updateLesson(s.text!, { title: 'Pengantar (revisi)' });
    const after = await client.getLesson(s.text!);
    expect(after).toMatchObject({ title: 'Pengantar (revisi)', content: '<p>Halo</p>', lessonType: 'text' });

    await client.updateLesson(s.text!, { content: null });
    expect((await client.getLesson(s.text!))!.content).toBeNull();

    await client.updateCourse(created.course!, { name: 'Kontrak Uji v2', description: null });
    expect(await client.getCourse(created.course!)).toMatchObject({ name: 'Kontrak Uji v2', description: null });
  });

  it('listCourses memfilter per tenant dan menghitung total', async () => {
    const page = await client.listCourses({ tenantId, page: 1, pageSize: 10 });
    expect(page.items.map((c) => c.name)).toEqual(['Kontrak Uji v2']);
    expect(page.total).toBe(1);
    expect((await client.listCourses({ tenantId: 'tenant-tak-dikenal', page: 1, pageSize: 10 })).total).toBe(0);
  });

  it('validasi Strapi (field wajib hilang) dilaporkan sebagai 502, bukan crash', async () => {
    await expect(client.createLesson(s.m1!, { title: undefined as unknown as string, order: 9 }, tenantId)).rejects.toMatchObject({ statusCode: 502 });
  });

  it('token salah -> 503 (konfigurasi), bukan 502', async () => {
    const bad = new StrapiContentClient({ baseUrl: url ?? 'http://localhost:1337', apiToken: 'salah' });
    await expect(bad.getCourse('x')).rejects.toMatchObject({ statusCode: 503 });
    await expect(bad.createModule(created.course!, { title: 'x', order: 0 })).rejects.toMatchObject({ statusCode: 503 });
  });

  it('menghapus: lesson, bab, lalu course; penghapusan ulang bersifat idempoten', async () => {
    await client.deleteLesson(s.quiz!);
    await client.deleteLesson(s.quiz!);
    expect(await client.getLesson(s.quiz!)).toBeNull();

    await client.deleteLesson(s.text!); await client.deleteLesson(s.task!);
    await client.deleteModule(s.m1!); await client.deleteModule(s.m2!);
    expect((await client.getCourseWithSyllabus(created.course!))!.syllabus.totalLessons).toBe(0);

    await client.deleteCourse(created.course!);
    expect(await client.getCourse(created.course!)).toBeNull();
    created.course = undefined;
  });
});
