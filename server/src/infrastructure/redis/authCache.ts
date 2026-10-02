import type { Redis } from 'ioredis';
import type { TenantStatus } from '@/domain/tenants';
import { redis, logRedisIssue } from '@/infrastructure/redis/client';

const TENANT_STATUS_TTL_SECONDS = 60;
const SESSION_REVOCATION_TTL_SECONDS = 8 * 24 * 60 * 60;

const tenantStatusKey = (tenantId: string) => `auth:tenant-status:${tenantId}`;
const revokedBeforeKey = (userId: string) => `auth:revoked-before:${userId}`;

function isTenantStatus(value: unknown): value is TenantStatus {
  return value === 'ACTIVE' || value === 'SUSPENDED';
}

export class TenantStatusCache {
  constructor(private readonly client: Redis | null = redis) {}

  async resolve(tenantId: string, loadFromDb: () => Promise<TenantStatus | null>): Promise<TenantStatus | null> {
    const cached = await this.read(tenantId);
    if (cached) return cached;

    const fresh = await loadFromDb();
    if (fresh) await this.fill(tenantId, fresh);
    return fresh;
  }

  async set(tenantId: string, status: TenantStatus): Promise<void> {
    if (!this.client) return;
    try {
      await this.client.set(tenantStatusKey(tenantId), status, 'EX', TENANT_STATUS_TTL_SECONDS);
    } catch (error) {
      logRedisIssue('gagal update cache status tenant (basi maks 60 detik)', error);
    }
  }

  private async read(tenantId: string): Promise<TenantStatus | null> {
    if (!this.client) return null;
    try {
      const value = await this.client.get(tenantStatusKey(tenantId));
      return isTenantStatus(value) ? value : null;
    } catch (error) {
      logRedisIssue('gagal baca cache status tenant, pakai DB', error);
      return null;
    }
  }

  private async fill(tenantId: string, status: TenantStatus): Promise<void> {
    if (!this.client) return;
    try {
      await this.client.set(tenantStatusKey(tenantId), status, 'EX', TENANT_STATUS_TTL_SECONDS, 'NX');
    } catch (error) {
      logRedisIssue('gagal isi cache status tenant', error);
    }
  }
}

export class SessionRevocation {
  constructor(private readonly client: Redis | null = redis) {}

  async revokeAll(userId: string): Promise<void> {
    if (!this.client) return;
    try {
      const nowSeconds = Math.floor(Date.now() / 1000);
      await this.client.set(revokedBeforeKey(userId), String(nowSeconds), 'EX', SESSION_REVOCATION_TTL_SECONDS);
    } catch (error) {
      logRedisIssue('gagal mencabut sesi user (token lama masih valid sampai expire)', error);
    }
  }

  async getRevokedBefore(userId: string): Promise<number | null> {
    if (!this.client) return null;
    try {
      const value = await this.client.get(revokedBeforeKey(userId));
      if (value === null) return null;
      const seconds = Number(value);
      return Number.isFinite(seconds) ? seconds : null;
    } catch (error) {
      logRedisIssue('gagal cek pencabutan sesi', error);
      return null;
    }
  }
}

export const tenantStatusCache = new TenantStatusCache();
export const sessionRevocation = new SessionRevocation();
