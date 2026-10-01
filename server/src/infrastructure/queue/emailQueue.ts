import { Queue } from 'bullmq';
import type { JobsOptions } from 'bullmq';
import { redis, logRedisIssue } from '@/infrastructure/redis/client';
import { EmailService } from '@/infrastructure/email/EmailService';
import type { SendEmailInput } from '@/infrastructure/email/EmailService';

export const EMAIL_QUEUE_NAME = 'email';
export const QUEUE_PREFIX = 'lumeno:bull';
const SEND_EMAIL_JOB = 'send-email';

/**
 * 5x percobaan dengan jeda 5s, 10s, 20s, 40s. Total ~75 detik, masih jauh di dalam masa berlaku OTP (10 menit).
 * Isi job (termasuk HTML email, jadi termasuk OTP) disimpan di Redis, makanya job sukses cepat dibuang.
 */
export const EMAIL_JOB_OPTIONS: JobsOptions = {
  attempts: 5,
  backoff: { type: 'exponential', delay: 5_000 },
  removeOnComplete: { age: 10 * 60, count: 100 },
  removeOnFail: { age: 24 * 60 * 60 },
};

export interface EmailQueuePort {
  /** Throw kalau job gagal dimasukkan ke antrean. */
  enqueue(input: SendEmailInput): Promise<void>;
}

export interface EmailSender {
  send(input: SendEmailInput): Promise<void>;
}

/**
 * Produser BullMQ. Memakai koneksi `redis` yang fail-fast (Redis mati -> langsung error, bukan nge-hang),
 * jadi request user gak ikut macet.
 *
 * Queue dibuat lazy dan dibuang tiap kali gagal: BullMQ cuma nyoba inisialisasi koneksi SEKALI, jadi Queue
 * yang dibuat waktu Redis mati akan rusak permanen. Dengan dibuat ulang, dia pulih sendiri begitu Redis balik.
 */
export class BullEmailQueue implements EmailQueuePort {
  private queue: Queue<SendEmailInput> | null = null;

  constructor(private readonly jobOptions: JobsOptions = EMAIL_JOB_OPTIONS) {}

  async enqueue(input: SendEmailInput): Promise<void> {
    const queue = this.getQueue();
    try {
      await queue.add(SEND_EMAIL_JOB, input, this.jobOptions);
    } catch (error) {
      this.discard();
      throw error;
    }
  }

  async close(): Promise<void> {
    const queue = this.queue;
    this.queue = null;
    await queue?.close();
  }

  private getQueue(): Queue<SendEmailInput> {
    const client = redis;
    if (!client || client.status !== 'ready') {
      throw new Error('Redis belum siap');
    }

    if (!this.queue) {
      const queue = new Queue<SendEmailInput>(EMAIL_QUEUE_NAME, { connection: client, prefix: QUEUE_PREFIX });
      // Tanpa listener 'error', EventEmitter melempar exception dan bisa mematikan proses.
      queue.on('error', (error) => logRedisIssue('antrean email error', error));
      this.queue = queue;
    }
    return this.queue;
  }

  private discard(): void {
    const queue = this.queue;
    this.queue = null;
    void queue?.close().catch(() => {});
  }
}

/**
 * Pengganti EmailService di controller: cuma nge-enqueue (cepat), dan TIDAK PERNAH throw.
 * Email itu notifikasi setelah data tersimpan; gagal kirim gak boleh bikin request yang udah sukses jadi error
 * (dulu: invoice udah lunas & transaksi commit, tapi SMTP error -> endpoint balikin 500).
 *
 * Tanpa Redis, atau kalau enqueue gagal, jatuh ke kirim langsung seperti sebelumnya.
 */
export class QueuedEmailService implements EmailSender {
  constructor(
    private readonly queue: EmailQueuePort | null,
    private readonly direct: EmailSender
  ) {}

  async send(input: SendEmailInput): Promise<void> {
    if (this.queue) {
      try {
        await this.queue.enqueue(input);
        return;
      } catch (error) {
        logRedisIssue('gagal masuk antrean email, kirim langsung', error);
      }
    }

    try {
      await this.direct.send(input);
    } catch (error) {
      console.error('[email] gagal mengirim email:', error instanceof Error ? error.message : error);
    }
  }
}

export const emailQueue: BullEmailQueue | null = redis ? new BullEmailQueue() : null;
export const queuedEmailService = new QueuedEmailService(emailQueue, new EmailService());
