import { eq, and, isNull, gt, desc } from 'drizzle-orm';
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

  async incrementAttempts(id: string): Promise<void> {
    const database = assertDb();
    const current = await database
      .select({ attempts: passwordResetTokens.attempts })
      .from(passwordResetTokens)
      .where(eq(passwordResetTokens.id, id))
      .limit(1);

    const nextAttempts = (current[0]?.attempts ?? 0) + 1;
    await database.update(passwordResetTokens).set({ attempts: nextAttempts }).where(eq(passwordResetTokens.id, id));
  }

  async markUsed(id: string): Promise<void> {
    const database = assertDb();
    await database.update(passwordResetTokens).set({ usedAt: new Date() }).where(eq(passwordResetTokens.id, id));
  }
}