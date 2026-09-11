import type { NextFunction, Request, Response } from 'express';
import { EntitlementService } from '@/application/services/EntitlementService';
import { EntitlementRepository } from '@/infrastructure/repositories/EntitlementRepository';
import { AppError } from '@/domain/errors';








export const requireFeature = (featureCode: string) => {
  return async (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Autentikasi diperlukan sebelum mengecek akses fitur',
      });
    }

    if (req.user.role === 'super_admin') {
      return next();
    }

    if (!req.user.tenantId) {
      return res.status(403).json({
        success: false,
        message: 'Akun ini tidak terikat ke tenant manapun',
      });
    }

    try {
      const entitlementService = new EntitlementService(new EntitlementRepository());
      const allowed = await entitlementService.hasFeature(req.user.tenantId, featureCode);

      if (!allowed) {
        return res.status(403).json({
          success: false,
          message: `Tenant ini tidak memiliki akses ke fitur "${featureCode}" pada plan-nya saat ini`,
        });
      }

      return next();
    } catch (error) {
      if (error instanceof AppError) {
        return res.status(error.statusCode).json({ success: false, message: error.message });
      }

      return res.status(500).json({ success: false, message: 'Gagal memeriksa akses fitur' });
    }
  };
};
