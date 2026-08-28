import { randomInt, createHash } from 'crypto';
import { UserRepository } from '@/infrastructure/repositories/UserRepository';
import { PasswordResetRepository } from '@/infrastructure/repositories/PasswordResetRepository';
import { EmailService } from '@/infrastructure/email/EmailService';

const OTP_TTL_MS = 10 * 60 * 1000;

function generateOtp(): string {
  return randomInt(100000, 1000000).toString();
}

function hashOtp(otp: string): string {
  return createHash('sha256').update(otp).digest('hex');
}

export class RequestPasswordResetUseCase {
  constructor(
    private userRepository: UserRepository,
    private passwordResetRepository: PasswordResetRepository,
    private emailService: EmailService
  ) {}

  async execute(email: string): Promise<void> {
    const user = await this.userRepository.findByEmail(email);

    if (!user) {
      return;
    }

    const otp = generateOtp();
    const otpHash = hashOtp(otp);
    const expiresAt = new Date(Date.now() + OTP_TTL_MS);

    await this.passwordResetRepository.create(user.id, otpHash, expiresAt);

    await this.emailService.send({
      to: user.email,
      subject: 'Kode OTP Reset Password Lumeno',
      html: `
        <p>Halo ${user.name},</p>
        <p>Kode OTP buat reset password akun Lumeno kamu:</p>
        <h2 style="letter-spacing: 4px;">${otp}</h2>
        <p>Kode ini berlaku 10 menit dan cuma bisa dipakai sekali. Jangan kasih kode ini ke siapa pun.</p>
        <p>Kalau kamu gak ngerasa minta reset password, abaikan aja email ini.</p>
      `,
    });
  }
}