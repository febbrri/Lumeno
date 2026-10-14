import type { Request, Response } from 'express';
import asyncHandler from 'express-async-handler';
import { CreateInvoiceUseCase } from '@/application/use-cases/CreateInvoiceUseCase';
import { MarkInvoiceAsPaidUseCase } from '@/application/use-cases/MarkInvoiceAsPaidUseCase';
import { ListInvoicesUseCase } from '@/application/use-cases/ListInvoicesUseCase';
import { TenantRepository } from '@/infrastructure/repositories/TenantRepository';
import { UserRepository } from '@/infrastructure/repositories/UserRepository';
import { InvoiceRepository } from '@/infrastructure/repositories/InvoiceRepository';
import { EntitlementRepository } from '@/infrastructure/repositories/EntitlementRepository';
import { queuedEmailService } from '@/infrastructure/queue/emailQueue';
import { createInvoiceSchema, listInvoicesQuerySchema } from '@/presentation/dtos/InvoiceDTO';

export class InvoiceController {
  static create = asyncHandler(async (req: Request, res: Response) => {
    const { tenantId } = createInvoiceSchema.parse(req.body);

    const useCase = new CreateInvoiceUseCase(
      new TenantRepository(),
      new UserRepository(),
      new InvoiceRepository(),
      queuedEmailService
    );
    const invoice = await useCase.execute(tenantId);

    res.status(201).json({ success: true, message: 'Invoice berhasil dibuat', data: invoice });
  });

  static markPaid = asyncHandler(async (req: Request, res: Response) => {
    const invoiceId = req.params.invoiceId as string;

    const useCase = new MarkInvoiceAsPaidUseCase(
      new InvoiceRepository(),
      new TenantRepository(),
      new UserRepository(),
      queuedEmailService,
      new EntitlementRepository()
    );
    const invoice = await useCase.execute(invoiceId);

    res.status(200).json({ success: true, message: 'Invoice ditandai lunas', data: invoice });
  });

  static list = asyncHandler(async (req: Request, res: Response) => {
    const query = listInvoicesQuerySchema.parse(req.query);

    const useCase = new ListInvoicesUseCase(new InvoiceRepository());
    const result = await useCase.execute(query);

    res.status(200).json({ success: true, data: result });
  });

  static listForTenant = asyncHandler(async (req: Request, res: Response) => {
    const tenantId = req.params.tenantId as string;
    const query = listInvoicesQuerySchema.omit({ tenantId: true }).parse(req.query);

    const useCase = new ListInvoicesUseCase(new InvoiceRepository());
    const result = await useCase.execute({ ...query, tenantId });

    res.status(200).json({ success: true, data: result });
  });
}
