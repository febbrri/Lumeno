import { LearningContextRepository } from '@/infrastructure/repositories/LearningContextRepository';
import { ProgressRepository } from '@/infrastructure/repositories/ProgressRepository';
import { SubmissionRepository } from '@/infrastructure/repositories/SubmissionRepository';
import { ReportCardRepository } from '@/infrastructure/repositories/ReportCardRepository';
import { CurriculumRepository } from '@/infrastructure/repositories/CurriculumRepository';
import { EntitlementRepository } from '@/infrastructure/repositories/EntitlementRepository';
import { EntitlementService } from '@/application/services/EntitlementService';
import { courseContentProvider } from '@/infrastructure/strapi';
import { fileStorage } from '@/infrastructure/storage/LocalFileStorage';
import { queuedEmailService } from '@/infrastructure/queue/emailQueue';
import type { Request } from 'express';
import type { Actor } from '@/application/services/LearningAccess';
import type { StudentLearningDeps } from '@/application/use-cases/StudentLearningUseCase';

export const curriculumStore = new CurriculumRepository();
export const reportStore = new ReportCardRepository();
export const contextStore = new LearningContextRepository();
export const progressStore = new ProgressRepository();
export const submissionStore = new SubmissionRepository();

export const learningDeps: StudentLearningDeps = {
  context: contextStore,
  progress: progressStore,
  submissions: submissionStore,
  content: courseContentProvider,
};

export { courseContentProvider, fileStorage, queuedEmailService };

export const entitlementService = () => new EntitlementService(new EntitlementRepository());

export function actorFrom(req: Request): Actor {
  const user = req.user as NonNullable<Request['user']>;
  return { id: user.id, role: user.role, name: user.name };
}
