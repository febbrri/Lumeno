import 'dotenv/config';
import { Redis } from 'ioredis';

const REDIS_URL = process.env.REDIS_URL?.trim();
const BOOT_CONNECT_TIMEOUT_MS = 3000;
const LOG_THROTTLE_MS = 30_000;

let lastLogAt = 0;

/** Log masalah Redis maksimal 1x per 30 detik, biar log gak banjir pas Redis mati. */
export function logRedisIssue(context: string, error: unknown): void {
  const now = Date.now();
  if (now - lastLogAt < LOG_THROTTLE_MS) return;
  lastLogAt = now;
  console.warn(`[redis] ${context}:`, error instanceof Error ? error.message : error);
}

/**
 * null kalau REDIS_URL gak di-set. Semua pemakai HARUS tahan terhadap null / error Redis:
 * Redis cuma akselerator + rate limit, sumber kebenaran tetap MySQL.
 */
export const redis: Redis | null = REDIS_URL
  ? new Redis(REDIS_URL, {
      lazyConnect: true,
      // Redis mati -> command langsung gagal (bukan nunggu antrean) supaya request gak ikut lambat.
      enableOfflineQueue: false,
      maxRetriesPerRequest: 1,
      connectTimeout: BOOT_CONNECT_TIMEOUT_MS,
      retryStrategy: (times) => Math.min(times * 200, 2000),
    })
  : null;

redis?.on('error', (error) => logRedisIssue('koneksi error', error));

async function connectAtBoot(client: Redis): Promise<void> {
  let timer: NodeJS.Timeout | undefined;
  try {
    await Promise.race([
      client.connect(),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error(`timeout ${BOOT_CONNECT_TIMEOUT_MS}ms`)), BOOT_CONNECT_TIMEOUT_MS);
      }),
    ]);
    console.log('[redis] tersambung');
  } catch (error) {
    logRedisIssue('belum bisa tersambung saat boot (server tetap jalan, ioredis retry di background)', error);
  } finally {
    clearTimeout(timer);
  }
}

if (redis) {
  // Top-level await: modul yang import file ini (mis. rate limiter) baru dievaluasi setelah koneksi dicoba.
  await connectAtBoot(redis);
} else if (process.env.NODE_ENV !== 'test') {
  console.warn(
    '[redis] REDIS_URL belum di-set -> rate limit pakai memori proses, cache tenant & revoke sesi dimatikan. ' +
      'Cukup buat dev, JANGAN dipakai di production.'
  );
}
