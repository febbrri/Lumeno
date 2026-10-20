import { AppError } from '@/domain/errors';
import { isValidStorageKey } from '@/domain/fileStorage';
import { requireEnrollmentAccess } from '@/application/services/LearningAccess';
import type { Actor } from '@/application/services/LearningAccess';
import type { FileStoragePort } from '@/domain/fileStorage';
import type { LearningContextStore, SubmissionStore } from '@/domain/learningPorts';

export interface AuthorizedFile {
  path: string;
  downloadName: string;
}

const NOT_FOUND = 'File tidak ditemukan';

export class FileAccessUseCase {
  constructor(
    private submissions: SubmissionStore,
    private context: LearningContextStore,
    private storage: FileStoragePort
  ) {}

  async material(tenantId: string, key: string, requestedName?: string): Promise<AuthorizedFile> {
    if (!isValidStorageKey('materials', key) || !(await this.storage.exists(tenantId, 'materials', key))) {
      throw new AppError(NOT_FOUND, 404);
    }
    return { path: this.storage.absolutePath(tenantId, 'materials', key), downloadName: requestedName ?? key };
  }

  async submission(tenantId: string, ownerId: string, key: string, actor: Actor): Promise<AuthorizedFile> {
    const fileKey = `${ownerId}/${key}`;
    if (!isValidStorageKey('submissions', fileKey) || !(await this.storage.exists(tenantId, 'submissions', fileKey))) {
      throw new AppError(NOT_FOUND, 404);
    }

    const attached = await this.submissions.findByFileKey(tenantId, fileKey);
    if (attached) {
      await requireEnrollmentAccess(this.context, tenantId, attached.enrollmentId, actor);
      return { path: this.storage.absolutePath(tenantId, 'submissions', fileKey), downloadName: attached.fileName ?? key };
    }

    if (actor.role === 'student' && actor.id === ownerId) {
      return { path: this.storage.absolutePath(tenantId, 'submissions', fileKey), downloadName: key };
    }
    throw new AppError(NOT_FOUND, 404);
  }
}
