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

export class ResetPasswordUseCase {
  constructor(
    private userRepository: UserRepository,
    private passwordResetRepository: PasswordResetRepository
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

    const otpHash = hashOtp(otp);
    if (otpHash !== resetOtp.otpHash) {
      await this.passwordResetRepository.incrementAttempts(resetOtp.id);
      throw new AppError(GENERIC_ERROR, 400);
    }

    const passwordHash = await bcrypt.hash(newPassword, SALT_ROUNDS);
    await this.userRepository.updatePasswordHash(user.id, passwordHash);

    await this.passwordResetRepository.markUsed(resetOtp.id);
  }
}