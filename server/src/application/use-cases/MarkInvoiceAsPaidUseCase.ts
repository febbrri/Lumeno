import { AppError } from '@/domain/errors';
import { InvoiceRepository } from '@/infrastructure/repositories/InvoiceRepository';
import { TenantRepository } from '@/infrastructure/repositories/TenantRepository';
import { UserRepository } from '@/infrastructure/repositories/UserRepository';
import { EmailService } from '@/infrastructure/email/EmailService';
import type { Invoice } from '@/domain/invoices';

export class MarkInvoiceAsPaidUseCase {
  constructor(
    private invoiceRepository: InvoiceRepository,
    private tenantRepository: TenantRepository,
    private userRepository: UserRepository,
    private emailService: EmailService
  ) {}

  async execute(invoiceId: string): Promise<Invoice> {
    const invoice = await this.invoiceRepository.findById(invoiceId);
    if (!invoice) {
      throw new AppError('Invoice tidak ditemukan', 404);
    }

    if (invoice.status === 'paid') {
      throw new AppError('Invoice ini udah berstatus paid sebelumnya', 409);
    }

    const updated = await this.invoiceRepository.markPaid(invoiceId);

    const tenant = await this.tenantRepository.findById(invoice.tenantId);
    const admin = await this.userRepository.findAdminByTenantId(invoice.tenantId);

    if (admin && tenant) {
      await this.emailService.send({
        to: admin.email,
        subject: `Pembayaran Diterima - Invoice ${updated.invoiceNumber}`,
        html: `
          <p>Halo ${admin.name},</p>
          <p>Pembayaran untuk invoice <strong>${updated.invoiceNumber}</strong> (${tenant.name}) sebesar Rp ${updated.amount.toLocaleString('id-ID')} telah kami terima. Terima kasih!</p>
        `,
      });
    }

    return updated;
  }
}
