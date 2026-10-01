import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import multer from 'multer';
import path from 'path';
import 'dotenv/config';
import '@/src/presentation/middleware/authMiddleware';

import tenantRoutes from '@/presentation/routes/tenantRoutes';
import authRoutes from '@/presentation/routes/authRoutes';
import dashboardRoutes from '@/presentation/routes/dashboardRoutes';
import invoiceRoutes from '@/presentation/routes/invoiceRoutes';
import uploadRoutes from '@/presentation/routes/uploadRoutes';
import featureRoutes from '@/presentation/routes/featureRoutes';
import planRoutes from '@/presentation/routes/planRoutes';
import subscriptionRoutes from '@/presentation/routes/subscriptionRoutes';
import activityLogRoutes from '@/presentation/routes/activityLogRoutes';
import { startEmailWorker } from '@/infrastructure/queue/emailWorker';
import { emailQueue } from '@/infrastructure/queue/emailQueue';
import { requireAuth } from '@/presentation/middleware/authMiddleware';
import { createActivityLogMiddleware } from '@/presentation/middleware/activityLogMiddleware';
import { ActivityLogService } from '@/application/services/ActivityLogService';
import { ActivityLogRepository } from '@/infrastructure/repositories/ActivityLogRepository';

const app = express();
const PORT = process.env.PORT || 4000;

// Di belakang reverse proxy (nginx, Cloudflare, dll) req.ip harus dibaca dari X-Forwarded-For,
// kalau nggak, semua user kelihatan satu IP dan kena rate limit bareng. Isi jumlah proxy, mis. TRUST_PROXY=1.
const trustProxy = process.env.TRUST_PROXY?.trim();
if (trustProxy) {
  app.set('trust proxy', /^\d+$/.test(trustProxy) ? Number(trustProxy) : trustProxy);
}

app.use(helmet());
app.use(cors());
app.use(express.json());
app.use(morgan('dev'));
app.use(createActivityLogMiddleware(new ActivityLogService(new ActivityLogRepository())));

app.use(
  '/uploads',
  (req: Request, res: Response, next: NextFunction) => {
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    next();
  },
  express.static(path.join(process.cwd(), 'uploads'))
);

app.use('/api/tenants', tenantRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/invoices', invoiceRoutes);
app.use('/api/uploads', uploadRoutes);
app.use('/api/features', featureRoutes);
app.use('/api/plans', planRoutes);
app.use('/api/subscriptions', subscriptionRoutes);
app.use('/api/activity-logs', activityLogRoutes);

app.get('/api/profile', requireAuth, (req: Request, res: Response) => {
  res.status(200).json({
    success: true,
    data: {
      user: req.user,
    },
  });
});

app.get('/api/health', (req: Request, res: Response) => {
  res.status(200).json({ message: 'Lumeno Core Backend is running smooth!' });
});

app.use((err: any, req: Request, res: Response, next: NextFunction) => {
  console.error(err);

  if (err.name === 'ZodError') {
    return res.status(400).json({
      success: false,
      message: "Data tidak valid",
      errors: err.issues.map((issue: any) => ({
        field: issue.path[0],
        message: issue.message
      }))
    });
  }

  if (err instanceof multer.MulterError) {
    const messageByCode: Record<string, string> = {
      LIMIT_FILE_SIZE: 'Ukuran file maksimal 2MB',
      LIMIT_UNEXPECTED_FILE: 'Tipe file tidak didukung - cuma boleh PNG, JPEG, atau WEBP',
    };
    return res.status(400).json({
      success: false,
      message: messageByCode[err.code] ?? 'Gagal upload file',
    });
  }

  const statusCode = err.statusCode || 400;
  res.status(statusCode).json({
    success: false,
    message: err.message || "Terjadi kesalahan pada server",
  });
});

const server = app.listen(PORT, () => {
  console.log(`🚀 Server ready at http://localhost:${PORT}`);
});

const emailWorker = startEmailWorker();

// Tutup rapi: worker nunggu job yang lagi jalan selesai dulu, jadi email gak kekirim dobel gara-gara restart.
const SHUTDOWN_TIMEOUT_MS = 10_000;
let shuttingDown = false;

async function shutdown(signal: string) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`[shutdown] ${signal} diterima, menutup server...`);

  const forceExit = setTimeout(() => process.exit(1), SHUTDOWN_TIMEOUT_MS);
  forceExit.unref();

  server.close();
  await Promise.allSettled([emailWorker?.close(), emailQueue?.close()]);
  process.exit(0);
}

process.once('SIGTERM', () => void shutdown('SIGTERM'));
process.once('SIGINT', () => void shutdown('SIGINT'));
