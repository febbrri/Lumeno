import { eq, sql } from 'drizzle-orm';
import { db } from '@/src/infrastructure/db/index';
import { tenants, users, subscriptions, plans } from '@/src/infrastructure/db/schema';
import type { DashboardStats } from '@/domain/dashboard';
import { monthlyRecurringAmount, resolveBillingTerms } from '@/domain/billing';

function assertDb() {
  if (!db) {
    throw new Error('Database tidak dikonfigurasi. Set DATABASE_URL untuk menggunakan DashboardRepository.');
  }
  return db;
}

export class DashboardRepository {
  async getStats(): Promise<DashboardStats> {
    const database = assertDb();

    const [tenantCounts, userCountResult, activeSubs] = await Promise.all([
      database
        .select({ status: tenants.status, count: sql<number>`count(*)` })
        .from(tenants)
        .groupBy(tenants.status),

      database.select({ count: sql<number>`count(*)` }).from(users),

      database
        .select({
          planPrice: plans.price,
          planBillingCycle: plans.billingCycle,
          priceSnapshot: subscriptions.priceSnapshot,
          billingCycleSnapshot: subscriptions.billingCycleSnapshot,
        })
        .from(subscriptions)
        .innerJoin(plans, eq(plans.id, subscriptions.planId))
        .where(eq(subscriptions.status, 'active')),
    ]);

    let activeTenants = 0;
    let suspendedTenants = 0;
    for (const row of tenantCounts) {
      if (row.status === 'ACTIVE') activeTenants = Number(row.count);
      if (row.status === 'SUSPENDED') suspendedTenants = Number(row.count);
    }

    const mrr = activeSubs.reduce((sum, sub) => {
      const terms = resolveBillingTerms(
        {
          priceSnapshot: sub.priceSnapshot !== null ? Number(sub.priceSnapshot) : null,
          billingCycleSnapshot: sub.billingCycleSnapshot,
        },
        { price: Number(sub.planPrice), billingCycle: sub.planBillingCycle }
      );
      return sum + monthlyRecurringAmount(terms);
    }, 0);

    return {
      totalTenants: activeTenants + suspendedTenants,
      activeTenants,
      suspendedTenants,
      totalUsers: Number(userCountResult[0]?.count ?? 0),
      mrr: Math.round(mrr * 100) / 100,
    };
  }
}
