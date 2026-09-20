// POST /tenants is currently the only API response containing the first admin.
// Keep only these non-secret fields; local storage is a browser fallback, not
// a replacement for fetching the tenant profile from the server.
export interface TenantOnboardingInfo {
  tenant: { id: string; slug: string };
  admin: { name: string; email: string; role: string };
}

const key = (tenantId: string) => `lumeno:tenant-onboarding:${tenantId}`;

export function rememberTenant(info: TenantOnboardingInfo) {
  const serialized = JSON.stringify({
    tenant: { id: info.tenant.id, slug: info.tenant.slug },
    admin: { name: info.admin.name, email: info.admin.email, role: info.admin.role },
  });
  // Independent writes keep same-tab navigation working when local storage
  // is restricted, and future visits working when session storage is blocked.
  try {
    localStorage.setItem(key(info.tenant.id), serialized);
  } catch {
    // A storage failure must never cause the user to repeat POST /tenants.
  }
  try {
    sessionStorage.setItem(key(info.tenant.id), serialized);
  } catch {
    // Storage may be unavailable in private/restricted browser contexts.
  }
}

function parseTenant(raw: string | null, tenantId: string): TenantOnboardingInfo | null {
  try {
    const value = JSON.parse(raw ?? 'null');
    if (value?.tenant?.id !== tenantId || typeof value.tenant.slug !== 'string'
      || typeof value.admin?.name !== 'string' || typeof value.admin?.email !== 'string'
      || value.admin.role !== 'tenant_admin') return null;
    return {
      tenant: { id: value.tenant.id, slug: value.tenant.slug },
      admin: { name: value.admin.name, email: value.admin.email, role: value.admin.role },
    };
  } catch {
    return null;
  }
}

export function recallTenant(tenantId: string): TenantOnboardingInfo | null {
  try {
    const saved = parseTenant(localStorage.getItem(key(tenantId)), tenantId);
    if (saved) return saved;
  } catch {
    // Fall back to existing session data when persistent storage is blocked.
  }
  try {
    const legacy = parseTenant(sessionStorage.getItem(key(tenantId)), tenantId);
    if (legacy) rememberTenant(legacy);
    return legacy;
  } catch {
    return null;
  }
}
