import { DashboardRepository } from '@/infrastructure/repositories/DashboardRepository';
import type { DashboardStats } from '@/domain/dashboard';

export class GetDashboardStatsUseCase {
  constructor(private dashboardRepository: DashboardRepository) {}

  async execute(): Promise<DashboardStats> {
    return this.dashboardRepository.getStats();
  }
}
