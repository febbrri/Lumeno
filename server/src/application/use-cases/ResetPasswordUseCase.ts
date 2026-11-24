import { createHash } from 'crypto';
import bcrypt from 'bcrypt';
import { AppError } from '@/domain/errors';
import { UserRepository } from '@/infrastructure/repositories/UserRepository';
import { PasswordResetRepository } from '@/infrastructure/repositories/PasswordResetRepository';

const SALT_ROUNDS = 10;
const MAX_ATTEMPTS = 5;
const GENERIC_ERROR = 'Kode OTP tidak valid atau sudah kedaluwarsa';

function hashOtp(otp: string): string {
  return createHash('sha256').update(otp).digest('hex');
}

export interface SessionRevoker {
  revokeAll(userId: string): Promise<void>;
}

export class ResetPasswordUseCase {
  constructor(
    private userRepository: UserRepository,
    private passwordResetRepository: PasswordResetRepository,
    private sessionRevoker?: SessionRevoker
  ) {}

  async execute(email: string, otp: string, newPassword: string): Promise<void> {
    const user = await this.userRepository.findByEmail(email);
    if (!user) {
      throw new AppError(GENERIC_ERROR, 400);
    }

    const resetOtp = await this.passwordResetRepository.findLatestActiveByUserId(user.id);
    if (!resetOtp) {
      throw new AppError(GENERIC_ERROR, 400);
    }

    if (resetOtp.attempts >= MAX_ATTEMPTS) {
      throw new AppError(GENERIC_ERROR, 400);
    }

    if (hashOtp(otp) !== resetOtp.otpHash) {
      await this.passwordResetRepository.reserveAttempt(resetOtp.id, MAX_ATTEMPTS);
      throw new AppError(GENERIC_ERROR, 400);
    }

    const claimed = await this.passwordResetRepository.markUsed(resetOtp.id);
    if (!claimed) {
      throw new AppError(GENERIC_ERROR, 400);
    }

    const passwordHash = await bcrypt.hash(newPassword, SALT_ROUNDS);
    await this.userRepository.updatePasswordHash(user.id, passwordHash);

    await this.sessionRevoker?.revokeAll(user.id);
  }

  async verifyOtp(email: string, otp: string): Promise<void> {
    const user = await this.userRepository.findByEmail(email);
    const resetOtp = user ? await this.passwordResetRepository.findLatestActiveByUserId(user.id) : null;
    if (!resetOtp || resetOtp.attempts >= MAX_ATTEMPTS) throw new AppError(GENERIC_ERROR, 400);
    if (hashOtp(otp) !== resetOtp.otpHash) {
      await this.passwordResetRepository.reserveAttempt(resetOtp.id, MAX_ATTEMPTS);
      throw new AppError(GENERIC_ERROR, 400);
    }
  }
}
