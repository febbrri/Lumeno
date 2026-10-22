import type { ActivityLogRepository } from '@/infrastructure/repositories/ActivityLogRepository';
import type { CreateActivityLogInput } from '@/domain/activityLogs';

export class ActivityLogService {
  constructor(private activityLogRepository: Pick<ActivityLogRepository, 'create'>) {}

  async record(entry: CreateActivityLogInput): Promise<void> {
    try {
      await this.activityLogRepository.create(entry);
    } catch (error) {
      console.error('Gagal mencatat activity log:', error);
    }
  }
}
