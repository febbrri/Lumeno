import type { Request, Response } from 'express';
import asyncHandler from 'express-async-handler';
import { CreateSubscriptionUseCase } from '@/application/use-cases/CreateSubscriptionUseCase';
import { GetSubscriptionUseCase } from '@/application/use-cases/GetSubscriptionUseCase';
import { UpdateSubscriptionPlanUseCase } from '@/application/use-cases/UpdateSubscriptionPlanUseCase';
import { UpdateSubscriptionStatusUseCase } from '@/application/use-cases/UpdateSubscriptionStatusUseCase';
import { SetSubscriptionOverrideUseCase } from '@/application/use-cases/SetSubscriptionOverrideUseCase';
import { RemoveSubscriptionOverrideUseCase } from '@/application/use-cases/RemoveSubscriptionOverrideUseCase';
import { ListSubscriptionOverridesUseCase } from '@/application/use-cases/ListSubscriptionOverridesUseCase';
import { CheckEntitlementUseCase } from '@/application/use-cases/CheckEntitlementUseCase';
import { EntitlementService } from '@/application/services/EntitlementService';
import { TenantRepository } from '@/infrastructure/repositories/TenantRepository';
import { EntitlementRepository } from '@/infrastructure/repositories/EntitlementRepository';
import {
  createSubscriptionSchema,
  updateSubscriptionPlanSchema,
  updateSubscriptionStatusSchema,
  setSubscriptionOverrideSchema,
} from '@/presentation/dtos/EntitlementDTO';

export class SubscriptionController {
  static create = asyncHandler(async (req: Request, res: Response) => {
    const data = createSubscriptionSchema.parse(req.body);

    const useCase = new CreateSubscriptionUseCase(new TenantRepository(), new EntitlementRepository());
    const subscription = await useCase.execute(data);

    res.status(201).json({ success: true, message: 'Subscription berhasil dibuat', data: subscription });
  });

  static get = asyncHandler(async (req: Request, res: Response) => {
    const tenantId = req.params.tenantId as string;

    const useCase = new GetSubscriptionUseCase(new EntitlementRepository());
    const subscription = await useCase.execute(tenantId);

    res.status(200).json({ success: true, data: subscription });
  });

  static updatePlan = asyncHandler(async (req: Request, res: Response) => {
    const tenantId = req.params.tenantId as string;
    const { planId } = updateSubscriptionPlanSchema.parse(req.body);

    const useCase = new UpdateSubscriptionPlanUseCase(new EntitlementRepository());
    const subscription = await useCase.execute(tenantId, planId);

    res.status(200).json({ success: true, message: 'Plan subscription berhasil diubah', data: subscription });
  });

  static updateStatus = asyncHandler(async (req: Request, res: Response) => {
    const tenantId = req.params.tenantId as string;
    const { status } = updateSubscriptionStatusSchema.parse(req.body);

    const useCase = new UpdateSubscriptionStatusUseCase(new EntitlementRepository());
    const subscription = await useCase.execute(tenantId, status);

    res.status(200).json({ success: true, message: `Status subscription berhasil diubah menjadi ${status}`, data: subscription });
  });

  static setOverride = asyncHandler(async (req: Request, res: Response) => {
    const tenantId = req.params.tenantId as string;
    const featureCode = req.params.featureCode as string;
    const { value } = setSubscriptionOverrideSchema.parse(req.body);

    const useCase = new SetSubscriptionOverrideUseCase(new EntitlementRepository());
    const item = await useCase.execute({ tenantId, featureCode, value });

    res.status(200).json({ success: true, message: 'Override berhasil diatur', data: item });
  });

  static removeOverride = asyncHandler(async (req: Request, res: Response) => {
    const tenantId = req.params.tenantId as string;
    const featureCode = req.params.featureCode as string;

    const useCase = new RemoveSubscriptionOverrideUseCase(new EntitlementRepository());
    await useCase.execute(tenantId, featureCode);

    res.status(200).json({ success: true, message: 'Override berhasil dihapus' });
  });

  static listOverrides = asyncHandler(async (req: Request, res: Response) => {
    const tenantId = req.params.tenantId as string;

    const useCase = new ListSubscriptionOverridesUseCase(new EntitlementRepository());
    const overrides = await useCase.execute(tenantId);

    res.status(200).json({ success: true, data: overrides });
  });

  static checkEntitlement = asyncHandler(async (req: Request, res: Response) => {
    const tenantId = req.params.tenantId as string;
    const featureCode = req.params.featureCode as string;

    const useCase = new CheckEntitlementUseCase(new EntitlementService(new EntitlementRepository()));
    const result = await useCase.execute(tenantId, featureCode);

    res.status(200).json({ success: true, data: result });
  });
}
