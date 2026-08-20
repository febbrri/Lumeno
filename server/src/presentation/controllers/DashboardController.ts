import type { Request, Response } from 'express';
import asyncHandler from 'express-async-handler';
import { GetDashboardStatsUseCase } from '@/application/use-cases/GetDashboardStatsUseCase';
import { DashboardRepository } from '@/infrastructure/repositories/DashboardRepository';

export class DashboardController {
  // Layar Dashboard SuperAdmin - GET /api/dashboard/stats
  static getStats = asyncHandler(async (req: Request, res: Response) => {
    const useCase = new GetDashboardStatsUseCase(new DashboardRepository());
    const stats = await useCase.execute();

    res.status(200).json({ success: true, data: stats });
  });
}
