import http from 'http';
import { randomBytes } from 'crypto';
import type { AddressInfo } from 'net';

type Entity = Record<string, unknown> & { id: number; documentId: string };

export interface RecordedRequest {
  method: string;
  path: string;
  headers: http.IncomingHttpHeaders;
  body: unknown;
}

export interface FakeStrapi {
  url: string;
  courses: Map<string, Entity>;
  modules: Map<string, Entity>;
  lessons: Map<string, Entity>;
  requests: RecordedRequest[];
  failNext(status: number): void;
  close(): Promise<void>;
}

const COLLECTIONS = { courses: 'courses', modules: 'modules', lessons: 'lessons' } as const;

export async function startFakeStrapi(apiToken: string): Promise<FakeStrapi> {
  const stores = { courses: new Map<string, Entity>(), modules: new Map<string, Entity>(), lessons: new Map<string, Entity>() };
  const requests: RecordedRequest[] = [];
  let counter = 0;
  let failWith: number | null = null;

  const pick = (entity: Entity, fields: string[]): Record<string, unknown> => {
    const out: Record<string, unknown> = { id: entity.id, documentId: entity.documentId };
    for (const field of fields) if (field in entity) out[field] = entity[field];
    return out;
  };

  const fieldsOf = (params: URLSearchParams, prefix: string): string[] | null => {
    const list: string[] = [];
    for (const [key, value] of params) if (key.startsWith(`${prefix}[`)) list.push(value);
    return list.length > 0 ? list : null;
  };

  const present = (kind: keyof typeof stores, entity: Entity, params: URLSearchParams): Record<string, unknown> => {
    if (kind === 'courses') {
      const fields = fieldsOf(params, 'fields');
      const base: Record<string, unknown> = fields ? pick(entity, fields) : { ...entity };
      if (params.has('populate[modules][sort][0]')) {
        const modFields = fieldsOf(params, 'populate[modules][fields]');
        const lessonFields = fieldsOf(params, 'populate[modules][populate][lessons][fields]');
        base.modules = [...stores.modules.values()]
          .filter((module) => module.course === entity.documentId)
          .sort((a, b) => Number(a.order) - Number(b.order))
          .map((module) => ({
            ...(modFields ? pick(module, modFields) : module),
            lessons: [...stores.lessons.values()]
              .filter((lesson) => lesson.module === module.documentId)
              .sort((a, b) => Number(a.order) - Number(b.order))
              .map((lesson) => (lessonFields ? pick(lesson, lessonFields) : lesson)),
          }));
      }
      return base;
    }
    return { ...entity };
  };

  const normalizeRelations = (data: Record<string, unknown>) => {
    for (const relation of ['course', 'module']) {
      const value = data[relation] as { set?: string[] } | string | undefined;
      if (value && typeof value === 'object' && Array.isArray(value.set)) data[relation] = value.set[0];
    }
    return data;
  };

  const server = http.createServer((req, res) => {
    const chunks: Buffer[] = [];
    req.on('data', (chunk) => chunks.push(chunk));
    req.on('end', () => {
      const url = new URL(req.url ?? '/', 'http://localhost');
      let body: unknown = null;
      if (chunks.length > 0) {
        try { body = JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { body = null; }
      }
      requests.push({ method: req.method ?? 'GET', path: url.pathname, headers: req.headers, body });

      const send = (status: number, payload?: unknown) => {
        res.writeHead(status, { 'Content-Type': 'application/json' });
        res.end(payload === undefined ? undefined : JSON.stringify(payload));
      };

      if (req.headers.authorization !== `Bearer ${apiToken}`) return send(401, { error: { status: 401 } });
      if (failWith !== null) {
        const status = failWith;
        failWith = null;
        return send(status, { error: { message: 'dipaksa gagal' } });
      }

      const match = /^\/api\/(courses|modules|lessons)(?:\/([^/]+))?$/.exec(url.pathname);
      if (!match) return send(404, { error: { status: 404 } });
      const kind = match[1] as keyof typeof stores;
      const id = match[2] ? decodeURIComponent(match[2]) : null;
      const store = stores[kind];

      if (req.method === 'GET' && id === null) {
        let list = [...store.values()];
        const tenant = url.searchParams.get('filters[tenantId][$eq]');
        if (tenant) list = list.filter((entity) => entity.tenantId === tenant);
        list.sort((a, b) => String(a.name).localeCompare(String(b.name)));
        const page = Number(url.searchParams.get('pagination[page]') ?? 1);
        const size = Number(url.searchParams.get('pagination[pageSize]') ?? 25);
        const fields = fieldsOf(url.searchParams, 'fields');
        const items = list.slice((page - 1) * size, page * size).map((entity) => (fields ? pick(entity, fields) : entity));
        return send(200, { data: items, meta: { pagination: { total: list.length } } });
      }
      if (req.method === 'GET' && id) {
        const entity = store.get(id);
        return entity ? send(200, { data: present(kind, entity, url.searchParams) }) : send(404, { error: { status: 404 } });
      }

      const data = (body as { data?: Record<string, unknown> } | null)?.data;
      if (req.method === 'POST' && id === null) {
        if (!data || typeof data !== 'object') return send(400, { error: { status: 400 } });
        if (kind === 'courses' && (!data.name || !data.tenantId)) return send(400, { error: { message: 'name dan tenantId wajib' } });
        if (kind !== 'courses' && !data.title) return send(400, { error: { message: 'title wajib' } });
        const entity: Entity = { id: ++counter, documentId: randomBytes(12).toString('hex'), ...normalizeRelations({ ...data }) };
        store.set(entity.documentId, entity);
        return send(201, { data: entity });
      }
      if (req.method === 'PUT' && id) {
        const entity = store.get(id);
        if (!entity) return send(404, { error: { status: 404 } });
        Object.assign(entity, normalizeRelations({ ...(data ?? {}) }));
        return send(200, { data: entity });
      }
      if (req.method === 'DELETE' && id) {
        return store.delete(id) ? send(204) : send(404, { error: { status: 404 } });
      }
      return send(405, { error: { status: 405 } });
    });
  });

  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const address = server.address() as AddressInfo;

  return {
    url: `http://127.0.0.1:${address.port}`,
    ...stores,
    requests,
    failNext: (status: number) => { failWith = status; },
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  };
}

export { COLLECTIONS };
