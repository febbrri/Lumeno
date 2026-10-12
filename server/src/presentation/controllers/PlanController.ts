import type { Request, Response } from 'express';
import asyncHandler from 'express-async-handler';
import { CreatePlanUseCase } from '@/application/use-cases/CreatePlanUseCase';
import { ListPlansUseCase } from '@/application/use-cases/ListPlansUseCase';
import { GetPlanUseCase } from '@/application/use-cases/GetPlanUseCase';
import { UpdatePlanUseCase } from '@/application/use-cases/UpdatePlanUseCase';
import { UpdatePlanStatusUseCase } from '@/application/use-cases/UpdatePlanStatusUseCase';
import { SetPlanFeatureUseCase } from '@/application/use-cases/SetPlanFeatureUseCase';
import { RemovePlanFeatureUseCase } from '@/application/use-cases/RemovePlanFeatureUseCase';
import { EntitlementRepository } from '@/infrastructure/repositories/EntitlementRepository';
import {
  createPlanSchema,
  listPlansQuerySchema,
  setPlanFeatureSchema,
  updatePlanSchema,
  updatePlanStatusSchema,
} from '@/presentation/dtos/EntitlementDTO';

export class PlanController {
  static create = asyncHandler(async (req: Request, res: Response) => {
    const data = createPlanSchema.parse(req.body);

    const useCase = new CreatePlanUseCase(new EntitlementRepository());
    const plan = await useCase.execute(data);

    res.status(201).json({ success: true, message: 'Plan berhasil dibuat', data: plan });
  });

  static list = asyncHandler(async (req: Request, res: Response) => {
    const query = listPlansQuerySchema.parse(req.query);

    const useCase = new ListPlansUseCase(new EntitlementRepository());
    const plans = await useCase.execute(query);

    res.status(200).json({ success: true, data: plans });
  });

  static get = asyncHandler(async (req: Request, res: Response) => {
    const planId = req.params.planId as string;

    const useCase = new GetPlanUseCase(new EntitlementRepository());
    const plan = await useCase.execute(planId);

    res.status(200).json({ success: true, data: plan });
  });

  static update = asyncHandler(async (req: Request, res: Response) => {
    const planId = req.params.planId as string;
    const data = updatePlanSchema.parse(req.body);

    const useCase = new UpdatePlanUseCase(new EntitlementRepository());
    const plan = await useCase.execute(planId, data);

    res.status(200).json({ success: true, message: 'Konfigurasi plan berhasil diperbarui', data: plan });
  });

  static updateStatus = asyncHandler(async (req: Request, res: Response) => {
    const planId = req.params.planId as string;
    const { status } = updatePlanStatusSchema.parse(req.body);

    const useCase = new UpdatePlanStatusUseCase(new EntitlementRepository());
    const plan = await useCase.execute(planId, status);

    res.status(200).json({ success: true, message: `Status plan berhasil diubah menjadi ${status}`, data: plan });
  });

  static setFeature = asyncHandler(async (req: Request, res: Response) => {
    const planId = req.params.planId as string;
    const featureCode = req.params.featureCode as string;
    const { value } = setPlanFeatureSchema.parse(req.body);

    const useCase = new SetPlanFeatureUseCase(new EntitlementRepository());
    const item = await useCase.execute({ planId, featureCode, value });

    res.status(200).json({ success: true, message: 'Feature plan berhasil diatur', data: item });
  });

  static removeFeature = asyncHandler(async (req: Request, res: Response) => {
    const planId = req.params.planId as string;
    const featureCode = req.params.featureCode as string;

    const useCase = new RemovePlanFeatureUseCase(new EntitlementRepository());
    await useCase.execute(planId, featureCode);

    res.status(200).json({ success: true, message: 'Feature berhasil dihapus dari plan' });
  });
}
