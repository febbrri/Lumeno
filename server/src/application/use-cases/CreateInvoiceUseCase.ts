import { randomBytes } from 'crypto';
import { AppError } from '@/domain/errors';
import { TenantRepository } from '@/infrastructure/repositories/TenantRepository';
import { UserRepository } from '@/infrastructure/repositories/UserRepository';
import { InvoiceRepository } from '@/infrastructure/repositories/InvoiceRepository';
import { EmailService } from '@/infrastructure/email/EmailService';
import type { Invoice } from '@/domain/invoices';

const DUE_IN_DAYS = 7;

function generateInvoiceNumber(): string {
  const now = new Date();
  const yyyymm = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}`;
  const suffix = randomBytes(3).toString('hex').toUpperCase();
  return `INV-${yyyymm}-${suffix}`;
}

export class CreateInvoiceUseCase {
  constructor(
    private tenantRepository: TenantRepository,
    private userRepository: UserRepository,
    private invoiceRepository: InvoiceRepository,
    private emailService: EmailService
  ) {}

  async execute(tenantId: string): Promise<Invoice> {
    const tenant = await this.tenantRepository.findById(tenantId);
    if (!tenant) {
      throw new AppError('Tenant tidak ditemukan', 404);
    }

    const activeSubscription = await this.tenantRepository.findActiveSubscriptionWithPlan(tenantId);
    if (!activeSubscription) {
      throw new AppError('Tenant ini belum punya subscription aktif, gak bisa dibuatin invoice', 400);
    }

    const dueDate = new Date();
    dueDate.setDate(dueDate.getDate() + DUE_IN_DAYS);

    const invoice = await this.invoiceRepository.create({
      tenantId,
      subscriptionId: activeSubscription.subscriptionId,
      invoiceNumber: generateInvoiceNumber(),
      amount: activeSubscription.priceSnapshot ?? activeSubscription.planPrice,
      dueDate,
    });

    const admin = await this.userRepository.findAdminByTenantId(tenantId);
    if (admin) {
      await this.emailService.send({
        to: admin.email,
        subject: `Invoice ${invoice.invoiceNumber} - Lumeno`,
        html: `
          <p>Halo ${admin.name},</p>
          <p>Invoice baru untuk <strong>${tenant.name}</strong> telah diterbitkan.</p>
          <ul>
            <li>Nomor invoice: ${invoice.invoiceNumber}</li>
            <li>Jumlah: Rp ${invoice.amount.toLocaleString('id-ID')}</li>
            <li>Jatuh tempo: ${invoice.dueDate.toLocaleDateString('id-ID')}</li>
          </ul>
        `,
      });
    }

    return invoice;
  }
}
