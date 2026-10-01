import { Worker } from 'bullmq';
import type { Job } from 'bullmq';
import { redis, logRedisIssue } from '@/infrastructure/redis/client';
import { EmailService } from '@/infrastructure/email/EmailService';
import type { SendEmailInput } from '@/infrastructure/email/EmailService';
import { EMAIL_QUEUE_NAME, QUEUE_PREFIX } from '@/infrastructure/queue/emailQueue';
import type { EmailSender } from '@/infrastructure/queue/emailQueue';

const CONCURRENCY = 5;

export async function processEmailJob(job: Job<SendEmailInput>, sender: EmailSender): Promise<void> {
  // Kalau throw, BullMQ otomatis ngulang sesuai attempts/backoff di EMAIL_JOB_OPTIONS.
  await sender.send(job.data);
}

/**
 * Jalan di proses yang sama dengan API. Kalau nanti mau dipisah, cukup panggil fungsi ini dari entry point baru.
 * Return null kalau REDIS_URL gak di-set (email dikirim langsung, lihat QueuedEmailService).
 */
export function startEmailWorker(sender: EmailSender = new EmailService()): Worker<SendEmailInput> | null {
  if (!redis) return null;

  // Worker butuh koneksi blocking (maxRetriesPerRequest: null) dan antrean offline aktif, beda dengan koneksi API
  // yang sengaja fail-fast. Jadi bikin koneksi sendiri, dan BullMQ akan reconnect terus sampai Redis balik.
  const connection = redis.duplicate({ maxRetriesPerRequest: null, enableOfflineQueue: true, lazyConnect: false });
  connection.on('error', (error) => logRedisIssue('koneksi worker email error', error));

  const worker = new Worker<SendEmailInput>(EMAIL_QUEUE_NAME, (job) => processEmailJob(job, sender), {
    connection,
    prefix: QUEUE_PREFIX,
    concurrency: CONCURRENCY,
  });

  worker.on('error', (error) => logRedisIssue('worker email error', error));
  worker.on('failed', (job, error) => {
    if (!job) return;
    const maxAttempts = job.opts.attempts ?? 1;
    const outcome = job.attemptsMade >= maxAttempts ? 'MENYERAH' : 'akan dicoba lagi';
    // Sengaja gak nge-log alamat penerima (data pribadi); cukup id job + subject.
    console.error(`[email] job ${job.id} ("${job.data.subject}") gagal percobaan ${job.attemptsMade}/${maxAttempts} (${outcome}): ${error.message}`);
  });
  worker.on('closed', () => {
    connection.disconnect();
  });

  return worker;
}
