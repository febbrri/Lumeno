import type { NextFunction, Request, Response } from 'express';
import type { ActivityLogService } from '@/application/services/ActivityLogService';
import {
  extractAuthEmail,
  extractResponseTenantId,
  extractTargetTenantId,
  resolveActivityAction,
  resolveActivityStatus,
} from '@/domain/activityLogs';
import type { ActivityActor } from '@/domain/activityLogs';

const READ_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);
const ACTOR_KEY = 'activityActor';
const MESSAGE_KEY = 'activityMessage';
const RESPONSE_TENANT_KEY = 'activityResponseTenantId';
const MAX_MESSAGE_LENGTH = 500;
const MAX_PATH_LENGTH = 500;
const MAX_USER_AGENT_LENGTH = 500;

export const setActivityActor = (res: Response, actor: ActivityActor) => {
  res.locals[ACTOR_KEY] = actor;
};

function resolveActor(req: Request, res: Response): ActivityActor | null {
  if (req.user) {
    return {
      id: req.user.id,
      name: req.user.name || null,
      email: req.user.email,
      role: req.user.role,
      tenantId: req.user.tenantId,
    };
  }

  return (res.locals[ACTOR_KEY] as ActivityActor | undefined) ?? null;
}

function captureResponseDetails(res: Response) {
  const originalJson = res.json.bind(res);

  res.json = ((body?: unknown) => {
    if (typeof body === 'object' && body !== null && 'message' in body && typeof body.message === 'string') {
      res.locals[MESSAGE_KEY] = body.message;
    }
    res.locals[RESPONSE_TENANT_KEY] = extractResponseTenantId(body);
    return originalJson(body);
  }) as typeof res.json;
}

export const createActivityLogMiddleware = (service: Pick<ActivityLogService, 'record'>) => {
  return (req: Request, res: Response, next: NextFunction) => {
    captureResponseDetails(res);

    res.on('finish', () => {
      const path = (req.originalUrl.split('?')[0] ?? '').slice(0, MAX_PATH_LENGTH);
      if (!path.startsWith('/api/')) return;

      const actor = resolveActor(req, res);
      const { action, known } = resolveActivityAction(req.method, path);
      const isMutation = !READ_METHODS.has(req.method.toUpperCase());
      const shouldLog = actor ? isMutation || res.statusCode >= 400 : isMutation && known;
      if (!shouldLog) return;

      const tenantId =
        extractTargetTenantId(path, req.body) ??
        (res.locals[RESPONSE_TENANT_KEY] as string | null | undefined) ??
        actor?.tenantId ??
        null;

      const message = res.locals[MESSAGE_KEY];

      void service.record({
        tenantId,
        userId: actor?.id ?? null,
        actorName: actor?.name ?? null,
        actorEmail: actor?.email ?? extractAuthEmail(action, req.body),
        role: actor?.role ?? null,
        action,
        method: req.method.toUpperCase(),
        path,
        statusCode: res.statusCode,
        status: resolveActivityStatus(res.statusCode),
        message: typeof message === 'string' ? message.slice(0, MAX_MESSAGE_LENGTH) : null,
        ipAddress: req.ip ?? null,
        userAgent: req.get('user-agent')?.slice(0, MAX_USER_AGENT_LENGTH) ?? null,
      });
    });

    next();
  };
};
