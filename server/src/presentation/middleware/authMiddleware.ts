import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import type { AuthUser, UserRole } from '@/src/types/auth';
import type { TenantStatus } from '@/domain/tenants';
import { TenantRepository } from '@/infrastructure/repositories/TenantRepository';
import { sessionRevocation, tenantStatusCache } from '@/infrastructure/redis/authCache';

interface JwtPayload {
  sub?: string;
  id?: string;
  name?: string;
  email?: string;
  tenantId?: string | null;
  tenantSlug?: string | null;
  role?: string;
  /** Waktu token dibuat (detik). Otomatis diisi jsonwebtoken saat sign. */
  iat?: number;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

const JWT_SECRET = process.env.JWT_SECRET;

if (!JWT_SECRET || JWT_SECRET.length < 32) {
  throw new Error(
    'JWT_SECRET belum di-set atau terlalu pendek (minimal 32 karakter). ' +
    'Set environment variable JWT_SECRET dengan random string yang kuat sebelum menjalankan server, ' +
    'misalnya lewat `openssl rand -hex 32`. Lihat server/.env.example.'
  );
}

const normalizeRole = (role?: string): UserRole => {
  if (role === 'super_admin' || role === 'tenant_admin' || role === 'teacher' || role === 'student') {
    return role;
  }

  return 'student';
};

export const signAuthToken = (user: AuthUser) => {
  return jwt.sign(
    {
      sub: user.id,
      id: user.id,
      name: user.name,
      email: user.email,
      tenantId: user.tenantId,
      tenantSlug: user.tenantSlug,
      role: user.role,
    },
    JWT_SECRET,
    { expiresIn: '7d' }
  );
};

export interface AuthGuardDeps {
  /** null = tenant gak ditemukan. Implementasi default: cache Redis, fallback ke DB. */
  resolveTenantStatus(tenantId: string): Promise<TenantStatus | null>;
  /** Detik (unix). Token dengan iat lebih lama dari ini dianggap sudah dicabut. null = gak ada pencabutan. */
  getRevokedBefore(userId: string): Promise<number | null>;
}

export const createRequireAuth = (deps: AuthGuardDeps) => {
  return async (req: Request, res: Response, next: NextFunction) => {
    const authorization = req.headers.authorization;

    if (!authorization || !authorization.startsWith('Bearer ')) {
      return res.status(401).json({
        success: false,
        message: 'Token otorisasi tidak ditemukan. Gunakan format: Bearer <token>'
      });
    }

    const token = authorization.replace('Bearer ', '').trim();

    let decoded: JwtPayload;
    try {
      decoded = jwt.verify(token, JWT_SECRET) as JwtPayload;
    } catch (error) {
      return res.status(401).json({
        success: false,
        message: 'Token JWT tidak valid atau sudah expired'
      });
    }

    const userId = decoded.sub ?? decoded.id;

    if (!userId || !decoded.email) {
      return res.status(401).json({
        success: false,
        message: 'Token JWT tidak valid untuk user ini'
      });
    }

    const user: AuthUser = {
      id: userId,
      name: decoded.name ?? '',
      email: decoded.email,
      tenantId: decoded.tenantId ?? null,
      tenantSlug: decoded.tenantSlug ?? null,
      role: normalizeRole(decoded.role)
    };

    try {
      // super_admin gak terikat status tenant (sama seperti di requireTenantAccess / requireFeature).
      const needsTenantCheck = user.role !== 'super_admin' && user.tenantId !== null;

      const [revokedBefore, tenantStatus] = await Promise.all([
        deps.getRevokedBefore(user.id),
        needsTenantCheck ? deps.resolveTenantStatus(user.tenantId as string) : Promise.resolve<TenantStatus | undefined>(undefined),
      ]);

      if (revokedBefore !== null && decoded.iat !== undefined && decoded.iat < revokedBefore) {
        return res.status(401).json({
          success: false,
          message: 'Sesi sudah tidak berlaku (password diubah). Silakan login ulang'
        });
      }

      if (needsTenantCheck) {
        if (tenantStatus === null) {
          return res.status(403).json({
            success: false,
            message: 'Akses ditolak: lembaga untuk akun ini tidak ditemukan'
          });
        }

        if (tenantStatus === 'SUSPENDED') {
          return res.status(403).json({
            success: false,
            message: 'Akses ditolak: lembaga Anda sedang dinonaktifkan (SUSPENDED)'
          });
        }
      }
    } catch (error) {
      console.error('Gagal memverifikasi sesi:', error);
      return res.status(500).json({
        success: false,
        message: 'Gagal memverifikasi sesi'
      });
    }

    req.user = user;
    return next();
  };
};

const tenantRepository = new TenantRepository();

export const requireAuth = createRequireAuth({
  resolveTenantStatus: (tenantId) =>
    tenantStatusCache.resolve(tenantId, async () => (await tenantRepository.findById(tenantId))?.status ?? null),
  getRevokedBefore: (userId) => sessionRevocation.getRevokedBefore(userId),
});

export const requireRole = (allowedRoles: UserRole[]) => {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Autentikasi diperlukan sebelum mengecek peran'
      });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: `Akses ditolak. Peran yang diizinkan: ${allowedRoles.join(', ')}`
      });
    }

    return next();
  };
};

export const requireTenantAccess = (tenantParamName = 'tenantId') => {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Autentikasi diperlukan sebelum validasi tenant'
      });
    }

    const tenantIdFromParams = req.params[tenantParamName];
    const tenantIdFromBody = typeof req.body?.tenantId === 'string' ? req.body.tenantId : undefined;
    const tenantIdFromQuery = typeof req.query?.tenantId === 'string' ? req.query.tenantId : undefined;
    const targetTenantId = tenantIdFromParams ?? tenantIdFromBody ?? tenantIdFromQuery;

    if (req.user.role === 'super_admin') {
      return next();
    }

    if (!targetTenantId) {
      return res.status(400).json({
        success: false,
        message: 'Tenant target tidak ditemukan di URL, body, atau query'
      });
    }

    if (!req.user.tenantId) {
      return res.status(403).json({
        success: false,
        message: 'Akun ini tidak terikat ke tenant manapun'
      });
    }

    if (req.user.tenantId !== targetTenantId) {
      return res.status(403).json({
        success: false,
        message: 'Akses tenant ditolak untuk akun ini'
      });
    }

    return next();
  };
};
