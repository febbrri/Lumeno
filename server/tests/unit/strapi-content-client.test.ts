import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { StrapiContentClient, UnconfiguredContentProvider, createContentProviderFromEnv } from '@/infrastructure/strapi/StrapiContentClient';

const TOKEN = 'rahasia-token-strapi-123';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

const courseEntity = {
  id: 7,
  documentId: 'doc-abc',
  name: 'Matematika',
  description: 'Dasar aljabar',
  tenantId: 'tenant-a',
  modules: [
    {
      id: 2,
      documentId: 'mod-2',
      title: 'Bab 2',
      order: 2,
      lessons: [{ id: 21, documentId: 'les-21', title: 'Pertidaksamaan', order: 0, lessonType: 'quiz' }],
    },
    {
      id: 1,
      documentId: 'mod-1',
      title: 'Bab 1',
      order: 1,
      lessons: [
        { id: 12, documentId: 'les-12', title: 'Persamaan', order: 2, lessonType: 'video' },
        { id: 11, documentId: 'les-11', title: 'Variabel', order: 1, lessonType: 'text' },
      ],
    },
  ],
};

describe('StrapiContentClient', () => {
  let calls: Array<{ url: URL; init: RequestInit }>;
  let respond: () => Response | Promise<Response>;
  let warn: ReturnType<typeof vi.spyOn>;
  let clock: number;

  const makeClient = (over: Partial<ConstructorParameters<typeof StrapiContentClient>[0]> = {}) =>
    new StrapiContentClient({
      baseUrl: 'http://strapi.test:1337',
      apiToken: TOKEN,
      now: () => clock,
      fetchFn: (async (input: RequestInfo | URL, init?: RequestInit) => {
        calls.push({ url: new URL(String(input)), init: init ?? {} });
        return respond();
      }) as typeof fetch,
      ...over,
    });

  beforeEach(() => {
    calls = [];
    clock = 1_000_000;
    respond = () => json({ data: courseEntity });
    warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  });

  afterEach(() => {
    warn.mockRestore();
  });

  describe('getCourseWithSyllabus', () => {
    it('membaca course lengkap dengan bab dan lesson terurut berdasarkan order, dan menghitung total lesson', async () => {
      const result = await makeClient().getCourseWithSyllabus('doc-abc');

      expect(result).toMatchObject({ id: 'doc-abc', name: 'Matematika', description: 'Dasar aljabar', tenantId: 'tenant-a' });
      expect(result!.syllabus.modules.map((m) => m.title)).toEqual(['Bab 1', 'Bab 2']);
      expect(result!.syllabus.modules[0]!.lessons.map((l) => l.title)).toEqual(['Variabel', 'Persamaan']);
      expect(result!.syllabus.modules[0]!.lessons.map((l) => l.lessonType)).toEqual(['text', 'video']);
      expect(result!.syllabus.totalLessons).toBe(3);
    });

    it('mengirim request GET ke course yang benar dengan populate bab > lesson dan hanya field yang dibutuhkan', async () => {
      await makeClient().getCourseWithSyllabus('doc-abc');

      const { url, init } = calls[0]!;
      expect(init.method).toBe('GET');
      expect(url.origin + url.pathname).toBe('http://strapi.test:1337/api/courses/doc-abc');
      expect(url.searchParams.get('populate[modules][sort][0]')).toBe('order:asc');
      expect(url.searchParams.get('populate[modules][populate][lessons][sort][0]')).toBe('order:asc');
      expect(url.searchParams.get('populate[modules][populate][lessons][fields][2]')).toBe('lessonType');
      expect(url.searchParams.get('fields[2]')).toBe('tenantId');
    });

    it('memakai API token sebagai Bearer; tanpa token tidak mengirim header Authorization', async () => {
      await makeClient().getCourseWithSyllabus('doc-abc');
      expect((calls[0]!.init.headers as Record<string, string>).Authorization).toBe(`Bearer ${TOKEN}`);

      calls.length = 0;
      await makeClient({ apiToken: undefined }).getCourseWithSyllabus('doc-abc');
      expect((calls[0]!.init.headers as Record<string, string>).Authorization).toBeUndefined();
    });

    it('id di URL di-encode sehingga tidak bisa menyusupkan path lain', async () => {
      await makeClient().getCourseWithSyllabus('../admin/users?x=1');
      const raw = calls[0]!.url.pathname;
      expect(raw).toBe('/api/courses/..%2Fadmin%2Fusers%3Fx%3D1');
      expect(calls[0]!.url.searchParams.get('x')).toBeNull();
    });

    it('base URL dengan garis miring di akhir tetap menghasilkan URL yang benar', async () => {
      await makeClient({ baseUrl: 'http://strapi.test:1337///' }).getCourseWithSyllabus('doc-abc');
      expect(calls[0]!.url.href.startsWith('http://strapi.test:1337/api/courses/doc-abc?')).toBe(true);
    });

    it('404 dari Strapi -> null (course tidak ada / belum terbit)', async () => {
      respond = () => json({ error: { status: 404 } }, 404);
      expect(await makeClient().getCourseWithSyllabus('x')).toBeNull();
    });

    it.each([[500], [502], [401], [403]])('status %i dari Strapi -> AppError 503 tanpa membocorkan detail', async (status) => {
      respond = () => json({ error: { message: 'detail internal rahasia' } }, status);
      await expect(makeClient().getCourseWithSyllabus('x')).rejects.toMatchObject({
        statusCode: 503,
        message: 'Layanan konten (Strapi) tidak dapat dihubungi',
      });
    });

    it('error jaringan -> 503', async () => {
      const client = makeClient({ fetchFn: (async () => { throw new TypeError('fetch failed'); }) as typeof fetch });
      await expect(client.getCourseWithSyllabus('x')).rejects.toMatchObject({ statusCode: 503 });
    });

    it('respons bukan JSON atau bukan objek -> 503', async () => {
      respond = () => new Response('<html>bad gateway</html>', { status: 200 });
      await expect(makeClient().getCourseWithSyllabus('x')).rejects.toMatchObject({ statusCode: 503 });

      respond = () => json(['bukan', 'objek']);
      await expect(makeClient().getCourseWithSyllabus('y')).rejects.toMatchObject({ statusCode: 503 });
    });

    it('timeout: request yang menggantung dibatalkan lalu menjadi 503', async () => {
      const hanging = ((_input: RequestInfo | URL, init?: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'TimeoutError')));
        })) as typeof fetch;

      const started = Date.now();
      await expect(makeClient({ fetchFn: hanging, timeoutMs: 30 }).getCourseWithSyllabus('x')).rejects.toMatchObject({ statusCode: 503 });
      expect(Date.now() - started).toBeLessThan(2000);
    });

    it('token tidak pernah muncul di log peringatan maupun di pesan error', async () => {
      respond = () => json({}, 500);
      const error = await makeClient().getCourseWithSyllabus('x').catch((e) => e);

      expect(String(error.message)).not.toContain(TOKEN);
      expect(JSON.stringify(warn.mock.calls)).not.toContain(TOKEN);
    });

    it('data yang tidak lengkap tidak membuat gagal: judul kosong diganti, id numerik dipakai jika tidak ada documentId', async () => {
      respond = () =>
        json({
          data: {
            id: 5,
            name: 'Tanpa Dokumen',
            tenantId: 'tenant-a',
            modules: [{ id: 9, order: 0, lessons: [{ id: 91 }, 'sampah', null] }, 'sampah', { title: 'Bab Tanpa Lesson' }],
          },
        });
      const result = await makeClient().getCourseWithSyllabus('5');

      expect(result!.id).toBe('5');
      expect(result!.syllabus.modules).toHaveLength(2);
      const first = result!.syllabus.modules.find((m) => m.id === '9')!;
      expect(first.title).toBe('Tanpa judul');
      expect(first.lessons).toEqual([{ id: '91', title: 'Tanpa judul', order: 0, lessonType: null }]);
      expect(result!.syllabus.totalLessons).toBe(1);
    });

    it('course tanpa bab menghasilkan silabus kosong, bukan error', async () => {
      respond = () => json({ data: { documentId: 'd', name: 'Kosong', tenantId: 'tenant-a' } });
      const result = await makeClient().getCourseWithSyllabus('d');
      expect(result!.syllabus).toEqual({ modules: [], totalLessons: 0 });
    });

    it('respons tanpa nama course dianggap tidak valid -> null', async () => {
      respond = () => json({ data: { documentId: 'd', tenantId: 'tenant-a' } });
      expect(await makeClient().getCourseWithSyllabus('d')).toBeNull();
    });

    describe('cache', () => {
      it('panggilan kedua dalam masa berlaku TTL tidak menghubungi Strapi lagi', async () => {
        const client = makeClient({ cacheTtlMs: 60_000 });
        await client.getCourseWithSyllabus('doc-abc');
        clock += 59_000;
        await client.getCourseWithSyllabus('doc-abc');
        expect(calls).toHaveLength(1);
      });

      it('setelah TTL lewat data diambil ulang', async () => {
        const client = makeClient({ cacheTtlMs: 60_000 });
        await client.getCourseWithSyllabus('doc-abc');
        clock += 60_001;
        await client.getCourseWithSyllabus('doc-abc');
        expect(calls).toHaveLength(2);
      });

      it('cache per course, dan hasil gagal/404 tidak di-cache', async () => {
        const client = makeClient();
        await client.getCourseWithSyllabus('satu');
        await client.getCourseWithSyllabus('dua');
        expect(calls).toHaveLength(2);

        respond = () => json({}, 404);
        await client.getCourseWithSyllabus('hilang');
        respond = () => json({ data: courseEntity });
        await client.getCourseWithSyllabus('hilang');
        expect(calls).toHaveLength(4);
      });
    });
  });

  describe('getCourse', () => {
    it('hanya meminta field dasar tanpa populate dan tidak memakai cache silabus', async () => {
      const course = await makeClient().getCourse('doc-abc');

      expect(course).toEqual({ id: 'doc-abc', name: 'Matematika', description: 'Dasar aljabar', tenantId: 'tenant-a' });
      const { url } = calls[0]!;
      expect([...url.searchParams.keys()].some((k) => k.startsWith('populate'))).toBe(false);
    });

    it('404 -> null; gangguan -> 503', async () => {
      respond = () => json({}, 404);
      expect(await makeClient().getCourse('x')).toBeNull();
      respond = () => json({}, 500);
      await expect(makeClient().getCourse('x')).rejects.toMatchObject({ statusCode: 503 });
    });
  });

  describe('listCourses (katalog per tenant)', () => {
    const page = { data: [courseEntity, { ...courseEntity, documentId: 'doc-2', name: 'IPA' }], meta: { pagination: { total: 42 } } };

    it('memfilter di sisi Strapi berdasarkan tenantId, mengurutkan nama, dan memakai pagination', async () => {
      respond = () => json(page);
      const result = await makeClient().listCourses({ tenantId: 'tenant-a', page: 3, pageSize: 10 });

      const { url } = calls[0]!;
      expect(url.pathname).toBe('/api/courses');
      expect(url.searchParams.get('filters[tenantId][$eq]')).toBe('tenant-a');
      expect(url.searchParams.get('sort[0]')).toBe('name:asc');
      expect(url.searchParams.get('pagination[page]')).toBe('3');
      expect(url.searchParams.get('pagination[pageSize]')).toBe('10');
      expect(result.total).toBe(42);
      expect(result.items.map((c) => c.id)).toEqual(['doc-abc', 'doc-2']);
    });

    it('tenantId yang berisi karakter aneh dikirim sebagai nilai query, tidak menambah filter lain', async () => {
      respond = () => json(page);
      await makeClient().listCourses({ tenantId: 'a&filters[tenantId][$ne]=x', page: 1, pageSize: 5 });

      const url = calls[0]!.url;
      expect(url.searchParams.get('filters[tenantId][$eq]')).toBe('a&filters[tenantId][$ne]=x');
      expect(url.searchParams.get('filters[tenantId][$ne]')).toBeNull();
    });

    it('baris yang rusak dibuang; total jatuh ke jumlah item jika meta tidak ada', async () => {
      respond = () => json({ data: [courseEntity, { documentId: 'tanpa-nama' }, 'sampah'] });
      const result = await makeClient().listCourses({ tenantId: 'tenant-a', page: 1, pageSize: 10 });
      expect(result.items).toHaveLength(1);
      expect(result.total).toBe(1);
    });

    it('respons tanpa array data atau 404 -> 503 (katalog tidak boleh diam-diam kosong)', async () => {
      respond = () => json({ data: null });
      await expect(makeClient().listCourses({ tenantId: 't', page: 1, pageSize: 5 })).rejects.toMatchObject({ statusCode: 503 });
      respond = () => json({}, 404);
      await expect(makeClient().listCourses({ tenantId: 't', page: 1, pageSize: 5 })).rejects.toMatchObject({ statusCode: 503 });
    });
  });

  describe('createContentProviderFromEnv', () => {
    it('tanpa STRAPI_URL: provider yang selalu gagal 503 dengan pesan konfigurasi jelas', async () => {
      const provider = createContentProviderFromEnv({});
      expect(provider).toBeInstanceOf(UnconfiguredContentProvider);
      await expect(provider.getCourse('x')).rejects.toMatchObject({ statusCode: 503, message: 'STRAPI_URL belum dikonfigurasi di server' });
      await expect(provider.getCourseWithSyllabus('x')).rejects.toMatchObject({ statusCode: 503 });
      await expect(provider.listCourses({ tenantId: 't', page: 1, pageSize: 5 })).rejects.toMatchObject({ statusCode: 503 });
    });

    it('STRAPI_URL kosong atau hanya spasi dianggap tidak dikonfigurasi', () => {
      expect(createContentProviderFromEnv({ STRAPI_URL: '   ' })).toBeInstanceOf(UnconfiguredContentProvider);
    });

    it('dengan STRAPI_URL membuat klien nyata', () => {
      expect(createContentProviderFromEnv({ STRAPI_URL: 'http://localhost:1337', STRAPI_API_TOKEN: 'x' })).toBeInstanceOf(StrapiContentClient);
    });
  });
});
