import { UserRepository } from '@/infrastructure/repositories/UserRepository';
import { EnrollmentRepository } from '@/infrastructure/repositories/EnrollmentRepository';
import { ClassRepository } from '@/infrastructure/repositories/ClassRepository';
import { ActivityLogRepository } from '@/infrastructure/repositories/ActivityLogRepository';
import { findManagedUser, toListItem } from '@/application/use-cases/TenantUserAccess';
import type { StudentLearningHistoryItem } from '@/domain/enrollments';
import type { ActivityStatus } from '@/domain/activityLogs';
import type { TenantUserListItem } from '@/domain/users';

const RECENT_ACTIVITY_LIMIT = 10;

export interface UserActivityItem {
  id: string;
  action: string;
  method: string;
  path: string;
  status: ActivityStatus;
  statusCode: number;
  message: string | null;
  createdAt: Date;
}

export interface MentorWorkload {
  activeEnrollments: number;
  completedEnrollments: number;
  totalEnrollments: number;
  classes: number;
}

export interface TenantUserDetail {
  user: TenantUserListItem;
  learningHistory?: StudentLearningHistoryItem[];
  workload?: MentorWorkload;
  recentActivity: UserActivityItem[];
}

export class GetTenantUserUseCase {
  constructor(
    private userRepository: UserRepository,
    private enrollmentRepository: EnrollmentRepository,
    private classRepository: ClassRepository,
    private activityLogRepository: ActivityLogRepository
  ) {}

  async execute(tenantId: string, userId: string): Promise<TenantUserDetail> {
    const target = await findManagedUser(this.userRepository, tenantId, userId);

    const logs = await this.activityLogRepository.list({ userId: target.id, page: 1, limit: RECENT_ACTIVITY_LIMIT });
    const recentActivity: UserActivityItem[] = logs.items.map((log) => ({
      id: log.id,
      action: log.action,
      method: log.method,
      path: log.path,
      status: log.status,
      statusCode: log.statusCode,
      message: log.message,
      createdAt: log.createdAt,
    }));

    const detail: TenantUserDetail = { user: toListItem(target), recentActivity };

    if (target.role === 'student') {
      detail.learningHistory = await this.enrollmentRepository.listByStudent(tenantId, target.id);
    }

    if (target.role === 'teacher') {
      const [active, completed, total, classes] = await Promise.all([
        this.enrollmentRepository.countByMentor(tenantId, target.id, 'active'),
        this.enrollmentRepository.countByMentor(tenantId, target.id, 'completed'),
        this.enrollmentRepository.countByMentor(tenantId, target.id),
        this.classRepository.countByTeacher(tenantId, target.id),
      ]);
      detail.workload = { activeEnrollments: active, completedEnrollments: completed, totalEnrollments: total, classes };
    }

    return detail;
  }
}
