import { eq, and, isNull, gt, lt, desc, sql } from 'drizzle-orm';
import { randomUUID } from 'crypto';
import { db } from '@/src/infrastructure/db/index';
import { passwordResetTokens } from '@/src/infrastructure/db/schema';
import type { PasswordResetOtp } from '@/domain/passwordReset';

type Row = typeof passwordResetTokens.$inferSelect;

function assertDb() {
  if (!db) {
    throw new Error('Database tidak dikonfigurasi. Set DATABASE_URL untuk menggunakan PasswordResetRepository.');
  }
  return db;
}

function toOtp(row: Row): PasswordResetOtp {
  return {
    id: row.id,
    userId: row.userId,
    otpHash: row.otpHash,
    attempts: row.attempts,
    expiresAt: row.expiresAt,
    usedAt: row.usedAt,
    createdAt: row.createdAt,
  };
}

export class PasswordResetRepository {
  async create(userId: string, otpHash: string, expiresAt: Date): Promise<PasswordResetOtp> {
    const database = assertDb();

    const id = randomUUID();
    await database.insert(passwordResetTokens).values({ id, userId, otpHash, expiresAt, attempts: 0 });

    return { id, userId, otpHash, attempts: 0, expiresAt, usedAt: null, createdAt: new Date() };
  }

  async findLatestActiveByUserId(userId: string): Promise<PasswordResetOtp | null> {
    const database = assertDb();

    const rows = await database
      .select()
      .from(passwordResetTokens)
      .where(
        and(
          eq(passwordResetTokens.userId, userId),
          isNull(passwordResetTokens.usedAt),
          gt(passwordResetTokens.expiresAt, new Date())
        )
      )
      .orderBy(desc(passwordResetTokens.createdAt))
      .limit(1);

    const row = rows[0];
    return row ? toOtp(row) : null;
  }

  /**
   * Ambil 1 jatah percobaan SECARA ATOMIK (satu UPDATE bersyarat), harus dipanggil SEBELUM OTP dibandingkan.
   * false = jatah habis / OTP sudah dipakai / sudah expired. Dengan begini request paralel gak bisa
   * nebak lebih dari `maxAttempts` kali (dulu: baca attempts, bandingin, baru increment -> bisa kelewat).
   */
  async reserveAttempt(id: string, maxAttempts: number): Promise<boolean> {
    const database = assertDb();

    const [result] = await database
      .update(passwordResetTokens)
      .set({ attempts: sql`${passwordResetTokens.attempts} + 1` })
      .where(
        and(
          eq(passwordResetTokens.id, id),
          lt(passwordResetTokens.attempts, maxAttempts),
          isNull(passwordResetTokens.usedAt),
          gt(passwordResetTokens.expiresAt, new Date())
        )
      );

    return result.affectedRows > 0;
  }

  /** Klaim OTP sekali pakai secara atomik. false = udah dipakai request lain duluan. */
  async markUsed(id: string): Promise<boolean> {
    const database = assertDb();

    const [result] = await database
      .update(passwordResetTokens)
      .set({ usedAt: new Date() })
      .where(and(eq(passwordResetTokens.id, id), isNull(passwordResetTokens.usedAt)));

    return result.affectedRows > 0;
  }
}