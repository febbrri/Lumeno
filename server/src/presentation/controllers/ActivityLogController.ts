import type { Request, Response } from 'express';
import asyncHandler from 'express-async-handler';
import { ListActivityLogsUseCase } from '@/application/use-cases/ListActivityLogsUseCase';
import { ActivityLogRepository } from '@/infrastructure/repositories/ActivityLogRepository';
import { listActivityLogsQuerySchema } from '@/presentation/dtos/ActivityLogDTO';

export class ActivityLogController {
  static list = asyncHandler(async (req: Request, res: Response) => {
    const query = listActivityLogsQuerySchema.parse(req.query);

    const useCase = new ListActivityLogsUseCase(new ActivityLogRepository());
    const result = await useCase.execute(query);

    res.status(200).json({ success: true, data: result });
  });
}
