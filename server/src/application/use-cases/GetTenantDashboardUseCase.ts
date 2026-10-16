import { EnrollmentRepository } from '@/infrastructure/repositories/EnrollmentRepository';
import { ClassRepository } from '@/infrastructure/repositories/ClassRepository';
import { UserRepository } from '@/infrastructure/repositories/UserRepository';
import { CourseRepository } from '@/infrastructure/repositories/CourseRepository';

export interface TenantDashboard {
  activeStudents: number;
  activeEnrollments: number;
  ongoingClasses: number;
  activeMentors: number;
  totalCourses: number;
}

export class GetTenantDashboardUseCase {
  constructor(
    private enrollmentRepository: EnrollmentRepository,
    private classRepository: ClassRepository,
    private userRepository: UserRepository,
    private courseRepository: CourseRepository
  ) {}

  async execute(tenantId: string): Promise<TenantDashboard> {
    const [activeStudents, activeEnrollments, classes, activeUsers, totalCourses] = await Promise.all([
      this.enrollmentRepository.countDistinctActiveStudents(tenantId),
      this.enrollmentRepository.countActiveByTenant(tenantId),
      this.classRepository.countByStatus(tenantId),
      this.userRepository.countByRole(tenantId, 'active'),
      this.courseRepository.countByTenant(tenantId),
    ]);

    return {
      activeStudents,
      activeEnrollments,
      ongoingClasses: classes.active,
      activeMentors: activeUsers.teacher,
      totalCourses,
    };
  }
}
