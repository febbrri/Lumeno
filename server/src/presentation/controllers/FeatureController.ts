import type { Request, Response } from 'express';
import asyncHandler from 'express-async-handler';
import { CreateFeatureUseCase } from '@/application/use-cases/CreateFeatureUseCase';
import { ListFeaturesUseCase } from '@/application/use-cases/ListFeaturesUseCase';
import { EntitlementRepository } from '@/infrastructure/repositories/EntitlementRepository';
import { createFeatureSchema } from '@/presentation/dtos/EntitlementDTO';

export class FeatureController {
  static create = asyncHandler(async (req: Request, res: Response) => {
    const data = createFeatureSchema.parse(req.body);

    const useCase = new CreateFeatureUseCase(new EntitlementRepository());
    const feature = await useCase.execute(data);

    res.status(201).json({ success: true, message: 'Feature berhasil dibuat', data: feature });
  });

  static list = asyncHandler(async (_req: Request, res: Response) => {
    const useCase = new ListFeaturesUseCase(new EntitlementRepository());
    const featuresList = await useCase.execute();

    res.status(200).json({ success: true, data: featuresList });
  });
}
