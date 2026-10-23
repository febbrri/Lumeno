import { AppError } from '@/domain/errors';
import { parseAssignmentConfig, parseQuizConfig } from '@/domain/contentAuthoring';
import type { ContentGateway, ContentLesson, LessonWrite } from '@/domain/contentAuthoring';
import type {
  ContentCatalogPage,
  ContentCourse,
  ContentCourseWithSyllabus,
  CourseSyllabus,
  SyllabusLesson,
  SyllabusModule,
} from '@/domain/courseContent';

const UNAVAILABLE_MESSAGE = 'Layanan konten (Strapi) tidak dapat dihubungi';
const UNTITLED = 'Tanpa judul';
const DEFAULT_TIMEOUT_MS = 8_000;
const DEFAULT_CACHE_TTL_MS = 30_000;
const MAX_CACHE_ENTRIES = 500;
const COURSE_FIELDS = ['name', 'description', 'tenantId'] as const;

const unavailable = () => new AppError(UNAVAILABLE_MESSAGE, 503);

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const asText = (value: unknown): string | null => {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
};

const asOrder = (value: unknown): number => (typeof value === 'number' && Number.isFinite(value) ? value : 0);

function entityId(entity: Record<string, unknown>): string | null {
  const documentId = asText(entity.documentId);
  if (documentId) return documentId;
  if (typeof entity.id === 'number' || (typeof entity.id === 'string' && entity.id.trim().length > 0)) {
    return String(entity.id);
  }
  return null;
}

function parseCourse(entity: unknown): ContentCourse | null {
  if (!isRecord(entity)) return null;
  const id = entityId(entity);
  const name = asText(entity.name);
  if (!id || !name) return null;
  return {
    id,
    name,
    description: typeof entity.description === 'string' ? entity.description : null,
    tenantId: asText(entity.tenantId),
  };
}

function parseSyllabus(entity: Record<string, unknown>): CourseSyllabus {
  const rawModules = Array.isArray(entity.modules) ? entity.modules : [];
  const modules: SyllabusModule[] = [];

  rawModules.forEach((rawModule, moduleIndex) => {
    if (!isRecord(rawModule)) return;
    const rawLessons = Array.isArray(rawModule.lessons) ? rawModule.lessons : [];
    const lessons: SyllabusLesson[] = [];

    rawLessons.forEach((rawLesson, lessonIndex) => {
      if (!isRecord(rawLesson)) return;
      lessons.push({
        id: entityId(rawLesson) ?? `lesson-${moduleIndex}-${lessonIndex}`,
        title: asText(rawLesson.title) ?? UNTITLED,
        order: asOrder(rawLesson.order),
        lessonType: asText(rawLesson.lessonType),
      });
    });

    lessons.sort((a, b) => a.order - b.order);
    modules.push({
      id: entityId(rawModule) ?? `module-${moduleIndex}`,
      title: asText(rawModule.title) ?? UNTITLED,
      order: asOrder(rawModule.order),
      lessons,
    });
  });

  modules.sort((a, b) => a.order - b.order);
  return { modules, totalLessons: modules.reduce((sum, module) => sum + module.lessons.length, 0) };
}

function parseLesson(entity: unknown): ContentLesson | null {
  if (!isRecord(entity)) return null;
  const id = entityId(entity);
  if (!id) return null;
  return {
    id,
    title: asText(entity.title) ?? UNTITLED,
    order: asOrder(entity.order),
    lessonType: asText(entity.lessonType),
    content: typeof entity.content === 'string' ? entity.content : null,
    videoUrl: asText(entity.videoUrl),
    fileUrl: asText(entity.fileUrl),
    fileName: asText(entity.fileName),
    quiz: parseQuizConfig(entity.quiz),
    assignment: parseAssignmentConfig(entity.assignment),
  };
}

export interface StrapiContentClientOptions {
  baseUrl: string;
  apiToken?: string | undefined;
  fetchFn?: typeof fetch | undefined;
  timeoutMs?: number | undefined;
  cacheTtlMs?: number | undefined;
  now?: (() => number) | undefined;
}

interface SendResult {
  status: number;
  body: unknown;
}

interface SendOptions {
  params?: URLSearchParams;
  body?: unknown;
  headers?: Record<string, string>;
}

export class StrapiContentClient implements ContentGateway {
  private readonly baseUrl: string;
  private readonly apiToken: string | undefined;
  private readonly fetchFn: typeof fetch;
  private readonly timeoutMs: number;
  private readonly cacheTtlMs: number;
  private readonly now: () => number;
  private readonly cache = new Map<string, { expiresAt: number; value: ContentCourseWithSyllabus }>();

  constructor(options: StrapiContentClientOptions) {
    this.baseUrl = options.baseUrl.replace(/\/+$/, '');
    this.apiToken = options.apiToken;
    this.fetchFn = options.fetchFn ?? fetch;
    this.timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    this.cacheTtlMs = options.cacheTtlMs ?? DEFAULT_CACHE_TTL_MS;
    this.now = options.now ?? Date.now;
  }

  async getCourse(contentCourseId: string): Promise<ContentCourse | null> {
    const params = new URLSearchParams();
    COURSE_FIELDS.forEach((field, index) => params.set(`fields[${index}]`, field));

    const result = await this.send('GET', `/api/courses/${encodeURIComponent(contentCourseId)}`, { params });
    if (result.status === 404) return null;
    this.assertReadable(result);
    return parseCourse((result.body as Record<string, unknown>).data);
  }

  async getCourseWithSyllabus(contentCourseId: string): Promise<ContentCourseWithSyllabus | null> {
    const cached = this.cache.get(contentCourseId);
    if (cached && cached.expiresAt > this.now()) return cached.value;

    const params = new URLSearchParams();
    COURSE_FIELDS.forEach((field, index) => params.set(`fields[${index}]`, field));
    params.set('populate[modules][sort][0]', 'order:asc');
    params.set('populate[modules][fields][0]', 'title');
    params.set('populate[modules][fields][1]', 'order');
    params.set('populate[modules][populate][lessons][sort][0]', 'order:asc');
    params.set('populate[modules][populate][lessons][fields][0]', 'title');
    params.set('populate[modules][populate][lessons][fields][1]', 'order');
    params.set('populate[modules][populate][lessons][fields][2]', 'lessonType');

    const result = await this.send('GET', `/api/courses/${encodeURIComponent(contentCourseId)}`, { params });
    if (result.status === 404) return null;
    this.assertReadable(result);

    const entity = (result.body as Record<string, unknown>).data;
    const course = parseCourse(entity);
    if (!course || !isRecord(entity)) return null;

    const value: ContentCourseWithSyllabus = { ...course, syllabus: parseSyllabus(entity) };
    this.remember(contentCourseId, value);
    return value;
  }

  async listCourses(params: { tenantId: string; page: number; pageSize: number }): Promise<ContentCatalogPage> {
    const query = new URLSearchParams();
    query.set('filters[tenantId][$eq]', params.tenantId);
    query.set('sort[0]', 'name:asc');
    query.set('pagination[page]', String(params.page));
    query.set('pagination[pageSize]', String(params.pageSize));
    COURSE_FIELDS.forEach((field, index) => query.set(`fields[${index}]`, field));

    const result = await this.send('GET', '/api/courses', { params: query });
    this.assertReadable(result);

    const body = result.body as Record<string, unknown>;
    if (!Array.isArray(body.data)) throw unavailable();

    const items = body.data.map(parseCourse).filter((course): course is ContentCourse => course !== null);
    const meta = isRecord(body.meta) ? body.meta : null;
    const pagination = meta && isRecord(meta.pagination) ? meta.pagination : null;
    const total = pagination && typeof pagination.total === 'number' ? pagination.total : items.length;
    return { items, total };
  }

  async getLesson(lessonId: string): Promise<ContentLesson | null> {
    const result = await this.send('GET', `/api/lessons/${encodeURIComponent(lessonId)}`, {});
    if (result.status === 404) return null;
    this.assertReadable(result);
    return parseLesson((result.body as Record<string, unknown>).data);
  }

  async createCourse(input: { tenantId: string; name: string; description: string | null }): Promise<ContentCourse> {
    const result = await this.write('POST', '/api/courses', {
      data: { name: input.name, description: input.description, tenantId: input.tenantId },
    }, { 'x-tenant-id': input.tenantId });
    const course = parseCourse(isRecord(result.body) ? result.body.data : null);
    if (!course) throw unavailable();
    return course;
  }

  async updateCourse(courseId: string, patch: { name?: string | undefined; description?: string | null | undefined }): Promise<void> {
    const data: Record<string, unknown> = {};
    if (patch.name !== undefined) data.name = patch.name;
    if (patch.description !== undefined) data.description = patch.description;
    await this.write('PUT', `/api/courses/${encodeURIComponent(courseId)}`, { data });
  }

  async deleteCourse(courseId: string): Promise<void> {
    await this.write('DELETE', `/api/courses/${encodeURIComponent(courseId)}`, undefined, undefined, true);
  }

  async createModule(courseId: string, input: { title: string; order: number }): Promise<{ id: string }> {
    const result = await this.write('POST', '/api/modules', {
      data: { title: input.title, order: input.order, course: { set: [courseId] } },
    });
    return this.createdId(result);
  }

  async updateModule(moduleId: string, patch: { title?: string | undefined; order?: number | undefined }): Promise<void> {
    const data: Record<string, unknown> = {};
    if (patch.title !== undefined) data.title = patch.title;
    if (patch.order !== undefined) data.order = patch.order;
    await this.write('PUT', `/api/modules/${encodeURIComponent(moduleId)}`, { data });
  }

  async deleteModule(moduleId: string): Promise<void> {
    await this.write('DELETE', `/api/modules/${encodeURIComponent(moduleId)}`, undefined, undefined, true);
  }

  async createLesson(moduleId: string, input: LessonWrite & { title: string; order: number }, tenantId: string): Promise<{ id: string }> {
    const result = await this.write(
      'POST',
      '/api/lessons',
      { data: { ...this.lessonData(input), order: input.order, module: { set: [moduleId] } } },
      { 'x-tenant-id': tenantId }
    );
    return this.createdId(result);
  }

  async updateLesson(lessonId: string, patch: LessonWrite & { order?: number | undefined; moduleId?: string | undefined }): Promise<void> {
    const data: Record<string, unknown> = this.lessonData(patch);
    if (patch.order !== undefined) data.order = patch.order;
    if (patch.moduleId !== undefined) data.module = { set: [patch.moduleId] };
    await this.write('PUT', `/api/lessons/${encodeURIComponent(lessonId)}`, { data });
  }

  async deleteLesson(lessonId: string): Promise<void> {
    await this.write('DELETE', `/api/lessons/${encodeURIComponent(lessonId)}`, undefined, undefined, true);
  }

  private lessonData(input: LessonWrite): Record<string, unknown> {
    const data: Record<string, unknown> = {};
    if (input.title !== undefined) data.title = input.title;
    if (input.lessonType !== undefined) data.lessonType = input.lessonType;
    if (input.content !== undefined) data.content = input.content;
    if (input.videoUrl !== undefined) data.videoUrl = input.videoUrl;
    if (input.fileUrl !== undefined) data.fileUrl = input.fileUrl;
    if (input.fileName !== undefined) data.fileName = input.fileName;
    if (input.quiz !== undefined) data.quiz = input.quiz;
    if (input.assignment !== undefined) data.assignment = input.assignment;
    return data;
  }

  private createdId(result: SendResult): { id: string } {
    const entity = isRecord(result.body) ? result.body.data : null;
    const id = isRecord(entity) ? entityId(entity) : null;
    if (!id) throw unavailable();
    return { id };
  }

  private remember(key: string, value: ContentCourseWithSyllabus): void {
    if (this.cacheTtlMs <= 0) return;
    if (this.cache.size >= MAX_CACHE_ENTRIES) {
      const oldest = this.cache.keys().next().value;
      if (oldest !== undefined) this.cache.delete(oldest);
    }
    this.cache.set(key, { expiresAt: this.now() + this.cacheTtlMs, value });
  }

  private assertReadable(result: SendResult): void {
    if (result.status >= 400 || !isRecord(result.body)) throw unavailable();
  }

  private async write(
    method: 'POST' | 'PUT' | 'DELETE',
    path: string,
    body?: unknown,
    headers: Record<string, string> = {},
    ignoreNotFound = false
  ): Promise<SendResult> {
    const options: SendOptions = { headers: { 'x-lumeno-managed': 'server', ...headers } };
    if (body !== undefined) options.body = body;

    let result: SendResult;
    try {
      result = await this.send(method, path, options);
    } finally {
      this.cache.clear();
    }

    if (result.status === 404) {
      if (ignoreNotFound) return result;
      throw new AppError('Konten tidak ditemukan di CMS', 404);
    }
    if (result.status >= 400) {
      throw new AppError('CMS menolak perubahan konten', 502);
    }
    return result;
  }

  private async send(method: string, path: string, options: SendOptions): Promise<SendResult> {
    const query = options.params?.toString();
    const url = `${this.baseUrl}${path}${query ? `?${query}` : ''}`;

    const headers: Record<string, string> = { Accept: 'application/json', ...(options.headers ?? {}) };
    if (this.apiToken) headers.Authorization = `Bearer ${this.apiToken}`;

    const init: RequestInit = { method, headers, signal: AbortSignal.timeout(this.timeoutMs) };
    if (options.body !== undefined) {
      headers['Content-Type'] = 'application/json';
      init.body = JSON.stringify(options.body);
    }

    let response: Response;
    try {
      response = await this.fetchFn(url, init);
    } catch (error) {
      console.warn(`[strapi] ${method} ${path} gagal: ${error instanceof Error ? error.name : 'error tidak dikenal'}`);
      throw unavailable();
    }

    const status = response.status;
    if (status === 404 || status === 400 || status === 409 || status === 422) {
      return { status, body: null };
    }
    if (status < 200 || status >= 300) {
      console.warn(`[strapi] ${method} ${path} dibalas status ${status}`);
      throw unavailable();
    }
    if (status === 204) return { status, body: null };

    let body: unknown;
    try {
      body = await response.json();
    } catch {
      console.warn(`[strapi] ${method} ${path} membalas selain JSON`);
      throw unavailable();
    }
    return { status, body };
  }
}

export class UnconfiguredContentProvider implements ContentGateway {
  private fail(): never {
    throw new AppError('STRAPI_URL belum dikonfigurasi di server', 503);
  }

  async getCourse(): Promise<ContentCourse | null> { return this.fail(); }
  async getCourseWithSyllabus(): Promise<ContentCourseWithSyllabus | null> { return this.fail(); }
  async listCourses(): Promise<ContentCatalogPage> { return this.fail(); }
  async getLesson(): Promise<ContentLesson | null> { return this.fail(); }
  async createCourse(): Promise<ContentCourse> { return this.fail(); }
  async updateCourse(): Promise<void> { return this.fail(); }
  async deleteCourse(): Promise<void> { return this.fail(); }
  async createModule(): Promise<{ id: string }> { return this.fail(); }
  async updateModule(): Promise<void> { return this.fail(); }
  async deleteModule(): Promise<void> { return this.fail(); }
  async createLesson(): Promise<{ id: string }> { return this.fail(); }
  async updateLesson(): Promise<void> { return this.fail(); }
  async deleteLesson(): Promise<void> { return this.fail(); }
}

export function createContentProviderFromEnv(env: Record<string, string | undefined>): ContentGateway {
  const baseUrl = env.STRAPI_URL?.trim();
  if (!baseUrl) return new UnconfiguredContentProvider();
  return new StrapiContentClient({ baseUrl, apiToken: env.STRAPI_API_TOKEN?.trim() || undefined });
}
