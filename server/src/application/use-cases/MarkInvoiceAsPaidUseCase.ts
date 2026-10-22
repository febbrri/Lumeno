import { AppError } from '@/domain/errors';
import { InvoiceRepository } from '@/infrastructure/repositories/InvoiceRepository';
import { TenantRepository } from '@/infrastructure/repositories/TenantRepository';
import { UserRepository } from '@/infrastructure/repositories/UserRepository';
import { EntitlementRepository } from '@/infrastructure/repositories/EntitlementRepository';
import { EmailService } from '@/infrastructure/email/EmailService';
import { computeRenewalEndDate } from '@/domain/billing';
import type { SubscriptionRenewal } from '@/domain/billing';
import type { Invoice } from '@/domain/invoices';

const DEFAULT_BILLING_CYCLE = 'monthly';

export class MarkInvoiceAsPaidUseCase {
  constructor(
    private invoiceRepository: InvoiceRepository,
    private tenantRepository: TenantRepository,
    private userRepository: UserRepository,
    private emailService: EmailService,
    private entitlementRepository: EntitlementRepository
  ) {}

  async execute(invoiceId: string): Promise<Invoice> {
    const invoice = await this.invoiceRepository.findById(invoiceId);
    if (!invoice) {
      throw new AppError('Invoice tidak ditemukan', 404);
    }

    if (invoice.status === 'paid') {
      throw new AppError('Invoice ini udah berstatus paid sebelumnya', 409);
    }

    if (invoice.status === 'canceled') {
      throw new AppError('Invoice yang udah dibatalkan gak bisa ditandai lunas', 409);
    }

    const renewal = await this.buildRenewal(invoice);
    const updated = await this.invoiceRepository.markPaid(invoiceId, renewal);

    const tenant = await this.tenantRepository.findById(invoice.tenantId);
    const admin = await this.userRepository.findAdminByTenantId(invoice.tenantId);

    if (admin && tenant) {
      const renewalNote = renewal
        ? `<p>Masa aktif langganan diperpanjang hingga <strong>${renewal.endDate.toLocaleDateString('id-ID')}</strong>.</p>`
        : '';

      await this.emailService.send({
        to: admin.email,
        subject: `Pembayaran Diterima - Invoice ${updated.invoiceNumber}`,
        html: `
          <p>Halo ${admin.name},</p>
          <p>Pembayaran untuk invoice <strong>${updated.invoiceNumber}</strong> (${tenant.name}) sebesar Rp ${updated.amount.toLocaleString('id-ID')} telah kami terima. Terima kasih!</p>
          ${renewalNote}
        `,
      });
    }

    return updated;
  }

  private async buildRenewal(invoice: Invoice): Promise<SubscriptionRenewal | null> {
    const subscription = invoice.subscriptionId
      ? await this.entitlementRepository.findSubscriptionById(invoice.subscriptionId)
      : await this.entitlementRepository.findSubscriptionByTenantId(invoice.tenantId);

    if (!subscription || subscription.tenantId !== invoice.tenantId) {
      return null;
    }

    let billingCycle = subscription.billingCycleSnapshot;
    if (!billingCycle) {
      const plan = await this.entitlementRepository.findPlanById(subscription.planId);
      billingCycle = plan?.billingCycle ?? DEFAULT_BILLING_CYCLE;
    }

    return {
      subscriptionId: subscription.id,
      endDate: computeRenewalEndDate(subscription.endDate, billingCycle),
      status: subscription.status === 'canceled' ? 'canceled' : 'active',
    };
  }
}
