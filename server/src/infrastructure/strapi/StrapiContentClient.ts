import { AppError } from '@/domain/errors';
import type {
  ContentCatalogPage,
  ContentCourse,
  ContentCourseWithSyllabus,
  CourseContentProvider,
  CourseSyllabus,
  SyllabusModule,
} from '@/domain/courseContent';

const DEFAULT_TIMEOUT_MS = 5000;
const DEFAULT_CACHE_TTL_MS = 60_000;
const UNAVAILABLE_MESSAGE = 'Layanan konten (Strapi) tidak dapat dihubungi';

export interface StrapiClientOptions {
  baseUrl: string;
  apiToken?: string | undefined;
  timeoutMs?: number | undefined;
  cacheTtlMs?: number | undefined;
  fetchFn?: typeof fetch | undefined;
  now?: (() => number) | undefined;
}

interface CacheEntry {
  expiresAt: number;
  value: ContentCourseWithSyllabus;
}

type Json = Record<string, unknown>;

function isRecord(value: unknown): value is Json {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function text(value: unknown): string | null {
  return typeof value === 'string' ? value : null;
}

function num(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function entityId(entity: Json): string | null {
  const documentId = entity.documentId;
  if (typeof documentId === 'string' && documentId) return documentId;
  const id = entity.id;
  if (typeof id === 'string' && id) return id;
  if (typeof id === 'number') return String(id);
  return null;
}

function toContentCourse(entity: unknown): ContentCourse | null {
  if (!isRecord(entity)) return null;
  const id = entityId(entity);
  const name = text(entity.name);
  if (!id || name === null) return null;
  return { id, name, description: text(entity.description), tenantId: text(entity.tenantId) };
}

function toSyllabus(entity: Json): CourseSyllabus {
  const rawModules = Array.isArray(entity.modules) ? entity.modules : [];

  const modules: SyllabusModule[] = rawModules
    .filter(isRecord)
    .map((moduleEntity, moduleIndex) => {
      const rawLessons = Array.isArray(moduleEntity.lessons) ? moduleEntity.lessons : [];
      const lessons = rawLessons
        .filter(isRecord)
        .map((lessonEntity, lessonIndex) => ({
          id: entityId(lessonEntity) ?? `lesson-${moduleIndex}-${lessonIndex}`,
          title: text(lessonEntity.title) ?? 'Tanpa judul',
          order: num(lessonEntity.order, lessonIndex),
          lessonType: text(lessonEntity.lessonType),
        }))
        .sort((a, b) => a.order - b.order);

      return {
        id: entityId(moduleEntity) ?? `module-${moduleIndex}`,
        title: text(moduleEntity.title) ?? 'Tanpa judul',
        order: num(moduleEntity.order, moduleIndex),
        lessons,
      };
    })
    .sort((a, b) => a.order - b.order);

  return { modules, totalLessons: modules.reduce((sum, module) => sum + module.lessons.length, 0) };
}

export class StrapiContentClient implements CourseContentProvider {
  private readonly baseUrl: string;
  private readonly apiToken: string | undefined;
  private readonly timeoutMs: number;
  private readonly cacheTtlMs: number;
  private readonly fetchFn: typeof fetch;
  private readonly now: () => number;
  private readonly cache = new Map<string, CacheEntry>();

  constructor(options: StrapiClientOptions) {
    this.baseUrl = options.baseUrl.replace(/\/+$/, '');
    this.apiToken = options.apiToken || undefined;
    this.timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    this.cacheTtlMs = options.cacheTtlMs ?? DEFAULT_CACHE_TTL_MS;
    this.fetchFn = options.fetchFn ?? fetch;
    this.now = options.now ?? Date.now;
  }

  async getCourse(contentCourseId: string): Promise<ContentCourse | null> {
    const query = new URLSearchParams();
    query.set('fields[0]', 'name');
    query.set('fields[1]', 'description');
    query.set('fields[2]', 'tenantId');

    const body = await this.request(`/api/courses/${encodeURIComponent(contentCourseId)}`, query);
    if (body === null) return null;
    return toContentCourse(body.data);
  }

  async getCourseWithSyllabus(contentCourseId: string): Promise<ContentCourseWithSyllabus | null> {
    const cached = this.cache.get(contentCourseId);
    if (cached && cached.expiresAt > this.now()) return cached.value;

    const query = new URLSearchParams();
    query.set('fields[0]', 'name');
    query.set('fields[1]', 'description');
    query.set('fields[2]', 'tenantId');
    query.set('populate[modules][fields][0]', 'title');
    query.set('populate[modules][fields][1]', 'order');
    query.set('populate[modules][sort][0]', 'order:asc');
    query.set('populate[modules][populate][lessons][fields][0]', 'title');
    query.set('populate[modules][populate][lessons][fields][1]', 'order');
    query.set('populate[modules][populate][lessons][fields][2]', 'lessonType');
    query.set('populate[modules][populate][lessons][sort][0]', 'order:asc');

    const body = await this.request(`/api/courses/${encodeURIComponent(contentCourseId)}`, query);
    if (body === null) return null;

    const entity = body.data;
    const course = toContentCourse(entity);
    if (!course || !isRecord(entity)) return null;

    const value: ContentCourseWithSyllabus = { ...course, syllabus: toSyllabus(entity) };
    this.cache.set(contentCourseId, { expiresAt: this.now() + this.cacheTtlMs, value });
    return value;
  }

  async listCourses(params: { tenantId: string; page: number; pageSize: number }): Promise<ContentCatalogPage> {
    const query = new URLSearchParams();
    query.set('filters[tenantId][$eq]', params.tenantId);
    query.set('fields[0]', 'name');
    query.set('fields[1]', 'description');
    query.set('fields[2]', 'tenantId');
    query.set('sort[0]', 'name:asc');
    query.set('pagination[page]', String(params.page));
    query.set('pagination[pageSize]', String(params.pageSize));

    const body = await this.request('/api/courses', query);
    if (body === null || !Array.isArray(body.data)) {
      throw new AppError(UNAVAILABLE_MESSAGE, 503);
    }

    const items = body.data.map(toContentCourse).filter((course): course is ContentCourse => course !== null);
    const meta = isRecord(body.meta) ? body.meta : {};
    const pagination = isRecord(meta.pagination) ? meta.pagination : {};
    return { items, total: num(pagination.total, items.length) };
  }

  private async request(path: string, query: URLSearchParams): Promise<Json | null> {
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (this.apiToken) headers.Authorization = `Bearer ${this.apiToken}`;

    let response: Response;
    try {
      response = await this.fetchFn(`${this.baseUrl}${path}?${query.toString()}`, {
        method: 'GET',
        headers,
        signal: AbortSignal.timeout(this.timeoutMs),
      });
    } catch (error) {
      console.warn('[strapi] gagal menghubungi Strapi:', error instanceof Error ? error.message : error);
      throw new AppError(UNAVAILABLE_MESSAGE, 503);
    }

    if (response.status === 404) return null;

    if (!response.ok) {
      console.warn(`[strapi] respons ${response.status} untuk ${path}`);
      throw new AppError(UNAVAILABLE_MESSAGE, 503);
    }

    try {
      const parsed: unknown = await response.json();
      if (!isRecord(parsed)) throw new Error('bentuk respons tidak dikenali');
      return parsed;
    } catch (error) {
      console.warn('[strapi] respons tidak bisa dibaca:', error instanceof Error ? error.message : error);
      throw new AppError(UNAVAILABLE_MESSAGE, 503);
    }
  }
}

export class UnconfiguredContentProvider implements CourseContentProvider {
  private fail(): never {
    throw new AppError('STRAPI_URL belum dikonfigurasi di server', 503);
  }

  async getCourse(): Promise<ContentCourse | null> {
    return this.fail();
  }

  async getCourseWithSyllabus(): Promise<ContentCourseWithSyllabus | null> {
    return this.fail();
  }

  async listCourses(): Promise<ContentCatalogPage> {
    return this.fail();
  }
}

export function createContentProviderFromEnv(env: NodeJS.ProcessEnv = process.env): CourseContentProvider {
  const baseUrl = env.STRAPI_URL?.trim();
  if (!baseUrl) return new UnconfiguredContentProvider();
  return new StrapiContentClient({ baseUrl, apiToken: env.STRAPI_API_TOKEN?.trim() });
}
