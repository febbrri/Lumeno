import { describe, expect, it, vi } from 'vitest';
import { StrapiContentClient, UnconfiguredContentProvider, createContentProviderFromEnv } from '@/infrastructure/strapi/StrapiContentClient';
import { AppError } from '@/domain/errors';

interface Call { url: URL; init: RequestInit; body: any; headers: Record<string, string> }

function harness(respond: (call: Call, index: number) => Response | Promise<Response>, options: { cacheTtlMs?: number } = {}) {
  const calls: Call[] = [];
  const fetchFn = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const call: Call = {
      url: new URL(String(input)),
      init: init ?? {},
      body: init?.body ? JSON.parse(String(init.body)) : null,
      headers: (init?.headers ?? {}) as Record<string, string>,
    };
    calls.push(call);
    return respond(call, calls.length - 1);
  }) as typeof fetch;
  const client = new StrapiContentClient({ baseUrl: 'http://strapi.test:1337', apiToken: 'rahasia', fetchFn, cacheTtlMs: options.cacheTtlMs ?? 60_000 });
  return { client, calls };
}

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const empty = (status: number) => new Response(null, { status });

describe('StrapiContentClient: penulisan konten', () => {
  it('createCourse: POST dengan tenantId, token, penanda server-managed dan x-tenant-id', async () => {
    const { client, calls } = harness(() => json({ data: { id: 1, documentId: 'doc-1', name: 'Fisika', description: 'D', tenantId: 't1' } }, 201));
    const created = await client.createCourse({ tenantId: 't1', name: 'Fisika', description: 'D' });

    expect(created).toEqual({ id: 'doc-1', name: 'Fisika', description: 'D', tenantId: 't1' });
    expect(calls[0]!.init.method).toBe('POST');
    expect(calls[0]!.url.pathname).toBe('/api/courses');
    expect(calls[0]!.body).toEqual({ data: { name: 'Fisika', description: 'D', tenantId: 't1' } });
    expect(calls[0]!.headers).toMatchObject({ Authorization: 'Bearer rahasia', 'Content-Type': 'application/json', 'x-lumeno-managed': 'server', 'x-tenant-id': 't1' });
  });

  it('createModule / createLesson: relasi dikirim lewat { set: [id] }', async () => {
    const { client, calls } = harness((call) => json({ data: { id: 9, documentId: call.url.pathname.endsWith('modules') ? 'mod-1' : 'les-1' } }, 201));
    expect(await client.createModule('course-1', { title: 'Bab 1', order: 0 })).toEqual({ id: 'mod-1' });
    expect(calls[0]!.body).toEqual({ data: { title: 'Bab 1', order: 0, course: { set: ['course-1'] } } });

    expect(await client.createLesson('mod-1', { title: 'L1', order: 2, lessonType: 'quiz', quiz: { passingScore: 70, questions: [] } }, 't1')).toEqual({ id: 'les-1' });
    expect(calls[1]!.body.data).toMatchObject({ title: 'L1', order: 2, lessonType: 'quiz', module: { set: ['mod-1'] }, quiz: { passingScore: 70, questions: [] } });
    expect(calls[1]!.headers['x-tenant-id']).toBe('t1');
  });

  it('updateLesson: hanya field yang diberikan yang dikirim; pindah bab lewat moduleId', async () => {
    const { client, calls } = harness(() => json({ data: { id: 1, documentId: 'x' } }));
    await client.updateLesson('les-1', { order: 3, moduleId: 'mod-2' });
    expect(calls[0]!.init.method).toBe('PUT');
    expect(calls[0]!.url.pathname).toBe('/api/lessons/les-1');
    expect(calls[0]!.body).toEqual({ data: { order: 3, module: { set: ['mod-2'] } } });

    await client.updateLesson('les-1', { title: 'Baru', content: null });
    expect(calls[1]!.body).toEqual({ data: { title: 'Baru', content: null } });
  });

  it('id di URL di-encode pada semua operasi tulis', async () => {
    const { client, calls } = harness(() => empty(204));
    await client.deleteLesson('../admin');
    await client.updateModule('a/b', { title: 'x' }).catch(() => undefined);
    expect(calls[0]!.url.pathname).toBe('/api/lessons/..%2Fadmin');
    expect(calls[1]!.url.pathname).toBe('/api/modules/a%2Fb');
  });

  it('delete bersifat idempoten: 404 dianggap sudah terhapus', async () => {
    const { client } = harness(() => empty(404));
    await expect(client.deleteLesson('x')).resolves.toBeUndefined();
    await expect(client.deleteModule('x')).resolves.toBeUndefined();
    await expect(client.deleteCourse('x')).resolves.toBeUndefined();
  });

  it.each([
    ['update tidak ditemukan -> 404', 404, 404],
    ['CMS menolak data (400) -> 502', 400, 502],
    ['konflik (409) -> 502', 409, 502],
    ['validasi (422) -> 502', 422, 502],
    ['token salah (401) -> 503', 401, 503],
    ['CMS error (500) -> 503', 500, 503],
  ])('%s', async (_label, strapiStatus, expected) => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const { client } = harness(() => empty(strapiStatus));
    const error = await client.updateLesson('x', { title: 'a' }).catch((e) => e);
    expect(error).toBeInstanceOf(AppError);
    expect(error.statusCode).toBe(expected);
  });

  it('jaringan putus saat menulis -> 503 tanpa membocorkan token', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const client = new StrapiContentClient({ baseUrl: 'http://x', apiToken: 'rahasia', fetchFn: (async () => { throw new TypeError('boom rahasia'); }) as typeof fetch });
    const error = await client.createModule('c', { title: 't', order: 0 }).catch((e) => e);
    expect(error.statusCode).toBe(503);
    expect(warn.mock.calls.flat().join(' ')).not.toContain('rahasia');
  });

  it('respons create tanpa id -> 503 (bukan id kosong yang diam-diam disimpan)', async () => {
    const { client } = harness(() => json({ data: { title: 'tanpa id' } }, 201));
    await expect(client.createModule('c', { title: 't', order: 0 })).rejects.toMatchObject({ statusCode: 503 });
    await expect(client.createCourse({ tenantId: 't', name: 'n', description: null })).rejects.toMatchObject({ statusCode: 503 });
  });

  it('cache silabus dibuang setelah penulisan, bahkan bila penulisan gagal', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    let reads = 0;
    const { client } = harness((call) => {
      if (call.init.method === 'GET') { reads += 1; return json({ data: { id: 1, documentId: 'c1', name: 'N', tenantId: 't', modules: [] } }); }
      return empty(500);
    });
    await client.getCourseWithSyllabus('c1');
    await client.getCourseWithSyllabus('c1');
    expect(reads).toBe(1);              
    await client.createModule('c1', { title: 'x', order: 0 }).catch(() => undefined);
    await client.getCourseWithSyllabus('c1');
    expect(reads).toBe(2);              
  });

  it('getLesson: memparse konten, kuis, dan tugas; 404 -> null; id di-encode', async () => {
    const { client, calls } = harness(() => json({ data: {
      id: 3, documentId: 'les-3', title: 'Kuis', order: 1, lessonType: 'quiz', content: '<p>x</p>', videoUrl: ' ', fileUrl: '/f', fileName: 'f.pdf',
      quiz: { passingScore: 60, questions: [{ id: 'q1', text: 'S', options: [{ id: 'a', text: 'A', correct: true }] }] },
      assignment: { maxScore: 20, submissionTypes: ['text'] },
    } }));
    const lesson = await client.getLesson('les/3');
    expect(calls[0]!.url.pathname).toBe('/api/lessons/les%2F3');
    expect(lesson).toMatchObject({ id: 'les-3', title: 'Kuis', lessonType: 'quiz', content: '<p>x</p>', videoUrl: null, fileUrl: '/f', fileName: 'f.pdf' });
    expect(lesson!.quiz).toMatchObject({ passingScore: 60 });
    expect(lesson!.assignment).toEqual({ maxScore: 20, submissionTypes: ['text'] });

    const missing = harness(() => empty(404));
    expect(await missing.client.getLesson('x')).toBeNull();
  });

  it('getLesson: respons korup -> 503', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const { client } = harness(() => new Response('<html>', { status: 200 }));
    await expect(client.getLesson('x')).rejects.toMatchObject({ statusCode: 503 });
  });
});

describe('Provider konten dari environment', () => {
  it('tanpa STRAPI_URL -> provider "unconfigured" yang gagal jelas (503) untuk semua operasi, termasuk menulis', async () => {
    const provider = createContentProviderFromEnv({});
    expect(provider).toBeInstanceOf(UnconfiguredContentProvider);
    for (const op of [
      () => provider.getLesson('x'),
      () => provider.createCourse({ tenantId: 't', name: 'n', description: null }),
      () => provider.createModule('c', { title: 't', order: 0 }),
      () => provider.createLesson('m', { title: 't', order: 0 }, 't'),
      () => provider.updateLesson('l', {}),
      () => provider.deleteLesson('l'),
    ]) {
      await expect(op()).rejects.toMatchObject({ statusCode: 503, message: expect.stringContaining('STRAPI_URL') });
    }
  });

  it('dengan STRAPI_URL -> client nyata (spasi dipangkas, token kosong diabaikan)', () => {
    expect(createContentProviderFromEnv({ STRAPI_URL: ' http://s:1337 ', STRAPI_API_TOKEN: '  ' })).toBeInstanceOf(StrapiContentClient);
    expect(createContentProviderFromEnv({ STRAPI_URL: '   ' })).toBeInstanceOf(UnconfiguredContentProvider);
  });
});
