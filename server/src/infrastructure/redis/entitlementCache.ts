import type { Redis } from 'ioredis';
import type { EntitlementCheckResult } from '@/domain/entitlements';
import { redis, logRedisIssue } from '@/infrastructure/redis/client';

/** Batas atas "telat"-nya hasil kalau invalidasi gagal (mis. Redis lagi putus). Invalidasi normal langsung. */
const RESULT_TTL_SECONDS = 5 * 60;
/** Harus lebih lama dari RESULT_TTL_SECONDS, kalau nggak, counter versi bisa reset ke 0 selagi hasil lama masih ada. */
const TENANT_VERSION_TTL_SECONDS = 24 * 60 * 60;

const ALL_VERSION_KEY = 'ent:ver:all';
const tenantVersionKey = (tenantId: string) => `ent:ver:tenant:${tenantId}`;

const VALID_SOURCES = new Set(['override', 'plan', 'none']);

function parseResult(raw: string | null): EntitlementCheckResult | null {
  if (raw === null) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (
      typeof parsed === 'object' && parsed !== null &&
      typeof (parsed as EntitlementCheckResult).featureCode === 'string' &&
      typeof (parsed as EntitlementCheckResult).hasFeature === 'boolean' &&
      VALID_SOURCES.has((parsed as EntitlementCheckResult).source)
    ) {
      return parsed as EntitlementCheckResult;
    }
  } catch {
    // isi rusak -> anggap miss, nanti ditimpa hasil dari DB
  }
  return null;
}

export interface EntitlementCacheLookup {
  hit: EntitlementCheckResult | null;
  /** Kunci tempat hasil BARU harus disimpan. null = cache gak tersedia. Lihat store(). */
  slot: string | null;
}

/** Sisi baca (dipakai EntitlementService). */
export interface EntitlementCheckCache {
  lookup(tenantId: string, featureCode: string): Promise<EntitlementCacheLookup>;
  store(slot: string | null, result: EntitlementCheckResult): Promise<void>;
}

/** Sisi tulis (dipakai EntitlementRepository setelah data di DB berubah). */
export interface EntitlementCacheInvalidator {
  invalidateTenant(tenantId: string): Promise<void>;
  invalidateAll(): Promise<void>;
}

/**
 * Cache hasil EntitlementService.check(). Kunci hasil memuat "versi": versi global (perubahan level plan)
 * dan versi per tenant (subscription / override). Invalidasi cukup menaikkan versi (INCR), jadi:
 *  - gak perlu nyari & menghapus key satu-satu, dan
 *  - gak ada race "baca DB lama -> data berubah -> hasil lama ditulis ke cache": lookup() mengunci versi
 *    SEBELUM DB dibaca, jadi hasil lama mendarat di key versi lama yang sudah gak dibaca siapa pun.
 *
 * Hasil ini cuma bergantung pada planId subscription, override, dan plan feature. Kalau suatu saat check()
 * mulai membaca status/endDate subscription, invalidasi juga harus dipanggil dari InvoiceRepository.markPaid.
 *
 * Error Redis TIDAK PERNAH bikin request gagal: jatuh ke DB.
 */
export class EntitlementCache implements EntitlementCheckCache, EntitlementCacheInvalidator {
  constructor(private readonly client: Redis | null = redis) {}

  async lookup(tenantId: string, featureCode: string): Promise<EntitlementCacheLookup> {
    const client = this.client;
    if (!client) return { hit: null, slot: null };

    try {
      const [allVersion, tenantVersion] = await client.mget(ALL_VERSION_KEY, tenantVersionKey(tenantId));
      const slot = `ent:${allVersion ?? 0}:${tenantVersion ?? 0}:${tenantId}:${featureCode}`;
      return { hit: parseResult(await client.get(slot)), slot };
    } catch (error) {
      logRedisIssue('gagal baca cache entitlement, pakai DB', error);
      return { hit: null, slot: null };
    }
  }

  async store(slot: string | null, result: EntitlementCheckResult): Promise<void> {
    if (!this.client || slot === null) return;
    try {
      await this.client.set(slot, JSON.stringify(result), 'EX', RESULT_TTL_SECONDS);
    } catch (error) {
      logRedisIssue('gagal isi cache entitlement', error);
    }
  }

  async invalidateTenant(tenantId: string): Promise<void> {
    const client = this.client;
    if (!client) return;
    const key = tenantVersionKey(tenantId);
    try {
      const results = await client.multi().incr(key).expire(key, TENANT_VERSION_TTL_SECONDS).exec();
      const failed = results?.find(([error]) => error);
      if (!results || failed) throw failed?.[0] ?? new Error('transaksi Redis dibatalkan');
    } catch (error) {
      logRedisIssue(`gagal invalidasi cache entitlement tenant (basi maks ${RESULT_TTL_SECONDS / 60} menit)`, error);
    }
  }

  /** Dipakai untuk perubahan level plan: mempengaruhi banyak tenant sekaligus, dan jarang terjadi. */
  async invalidateAll(): Promise<void> {
    if (!this.client) return;
    try {
      await this.client.incr(ALL_VERSION_KEY);
    } catch (error) {
      logRedisIssue(`gagal invalidasi cache entitlement global (basi maks ${RESULT_TTL_SECONDS / 60} menit)`, error);
    }
  }
}

export const entitlementCache = new EntitlementCache();
