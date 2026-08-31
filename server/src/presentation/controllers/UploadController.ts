import type { Request, Response } from 'express';
import { AppError } from '@/domain/errors';
import { logoPublicUrl } from '@/presentation/middleware/uploadMiddleware';

export class UploadController {
  static uploadLogo = (req: Request, res: Response) => {
    if (!req.file) {
      throw new AppError('File logo wajib diupload (field name: "logo")', 400);
    }

    res.status(201).json({
      success: true,
      message: 'Logo berhasil diupload',
      data: {
        logoUrl: logoPublicUrl(req.file.filename),
      },
    });
  };
}
