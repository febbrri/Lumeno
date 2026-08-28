export interface PasswordResetOtp {
  id: string;
  userId: string;
  otpHash: string;
  attempts: number;
  expiresAt: Date;
  usedAt: Date | null;
  createdAt: Date | null;
}