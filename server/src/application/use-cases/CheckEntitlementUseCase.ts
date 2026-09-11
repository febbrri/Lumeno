import { EntitlementService } from '@/application/services/EntitlementService';
import type { EntitlementCheckResult } from '@/domain/entitlements';




export class CheckEntitlementUseCase {
  constructor(private entitlementService: EntitlementService) {}

  async execute(tenantId: string, featureCode: string): Promise<EntitlementCheckResult> {
    return this.entitlementService.check(tenantId, featureCode);
  }
}
