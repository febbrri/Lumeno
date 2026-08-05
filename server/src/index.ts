// src/index.ts
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import 'dotenv/config';

import tenantRoutes from '@/presentation/routes/tenantRoutes';
import {
  requireAuth,
  requireRole,
  requireTenantAccess,
  signAuthToken,
} from '@/presentation/middleware/authMiddleware';

const app = express();
const PORT = process.env.PORT || 4000;

app.use(helmet());
app.use(cors());
app.use(express.json());
app.use(morgan('dev'));

app.use('/api/tenants', tenantRoutes);

app.post('/api/auth/mock-login', (req: Request, res: Response) => {
  const roleInput = String(req.body?.role || 'student');
  const tenantId = typeof req.body?.tenantId === 'string' ? req.body.tenantId : null;
  const role = (roleInput === 'super_admin' || roleInput === 'tenant_admin' || roleInput === 'student') ? roleInput : 'student';

  const token = signAuthToken({
    id: 'user-demo-123',
    email: 'demo@lumeno.test',
    tenantId,
    role,
  });

  res.status(200).json({
    success: true,
    token,
    user: {
      id: 'user-demo-123',
      email: 'demo@lumeno.test',
      tenantId,
      role,
    },
  });
});

app.get('/api/profile', requireAuth, (req: Request, res: Response) => {
  res.status(200).json({
    success: true,
    data: {
      user: req.user,
    },
  });
});

app.get('/api/tenants/:tenantId/overview', requireAuth, requireRole(['super_admin', 'tenant_admin']), requireTenantAccess('tenantId'), (req: Request, res: Response) => {
  res.status(200).json({
    success: true,
    message: 'Tenant overview accessed successfully',
    data: {
      tenantId: req.params.tenantId,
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

  const statusCode = err.statusCode || 400;
  res.status(statusCode).json({
    success: false,
    message: err.message || "Terjadi kesalahan pada server",
  });
});

app.listen(PORT, () => {
  console.log(`🚀 Server ready at http://localhost:${PORT}`);
});