import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import ts from 'typescript';

function load(file, globals = {}, dependencies = {}) {
  const source = readFileSync(new URL(`../src/lib/${file}.ts`, import.meta.url), 'utf8');
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  });
  const exports = {};
  runInNewContext(outputText, {
    exports, URLSearchParams, Error, ...globals,
    require: (name) => {
      assert.ok(name in dependencies, `Unexpected dependency: ${name}`);
      return dependencies[name];
    },
  });
  return exports;
}

test('reads all invoice pages and chooses the newest, even when it is on a later page', async () => {
  const calls = [];
  const signal = new AbortController().signal;
  const api = load('tenant-invoices', {}, { '@/lib/api': { fetchApi: async (url, options) => {
    calls.push(url);
    assert.equal(options.signal, signal);
    const page = new URL(url, 'http://local').searchParams.get('page');
    return { data: { items: [{ id: page, issuedAt: page === '1' ? '2026-01-01' : '2026-09-17', status: page === '1' ? 'paid' : 'unpaid' }], pagination: { totalPages: 2 } } };
  } } });
  const invoices = await api.getTenantInvoices('tenant-a', signal);
  assert.equal(calls.length, 2);
  assert.equal(invoices[0].id, '2');
  assert.equal(api.hasOutstandingInvoice(invoices), true);
});

test('only unpaid or overdue invoices block issuing another invoice', () => {
  const api = load('tenant-invoices', {}, { '@/lib/api': {} });
  for (const statuses of [[], ['paid'], ['canceled'], ['paid', 'canceled']]) {
    assert.equal(api.hasOutstandingInvoice(statuses.map((status) => ({ status }))), false);
  }
  for (const statuses of [['unpaid'], ['paid', 'overdue'], ['paid', 'unpaid']]) {
    assert.equal(api.hasOutstandingInvoice(statuses.map((status) => ({ status }))), true);
  }
});

test('a failed later invoice page fails the complete check instead of allowing invoice creation', async () => {
  const api = load('tenant-invoices', {}, { '@/lib/api': { fetchApi: async (url) => {
    if (url.includes('page=2')) throw new Error('Network unavailable');
    return { data: { items: [{ id: 'old', status: 'paid' }], pagination: { totalPages: 2 } } };
  } } });
  await assert.rejects(api.getTenantInvoices('tenant-a'), /Network unavailable/);
});

test('onboarding retains identity across reloads without storing passwords or extra response fields', () => {
  const values = new Map();
  const sessionStorage = { setItem: (key, value) => values.set(key, value), getItem: (key) => values.get(key) ?? null };
  const api = load('tenant-onboarding', { sessionStorage });
  api.rememberTenant({ tenant: { id: 'a', slug: 'academy' }, admin: { name: 'Admin', email: 'admin@example.test', role: 'tenant_admin', password: 'secret', passwordHash: 'hash' } });
  const reloaded = load('tenant-onboarding', { sessionStorage });
  assert.equal(reloaded.recallTenant('a').admin.email, 'admin@example.test');
  assert.equal(reloaded.recallTenant('b'), null);
  assert.doesNotMatch([...values.values()][0], /password|secret|hash/);
});

test('unavailable session storage does not turn successful creation into a failure', () => {
  const api = load('tenant-onboarding', { sessionStorage: { setItem() { throw new Error('Blocked'); }, getItem() { throw new Error('Blocked'); } } });
  assert.doesNotThrow(() => api.rememberTenant({ tenant: { id: 'a', slug: 'a' }, admin: { name: 'a', email: 'a', role: 'tenant_admin' } }));
  assert.equal(api.recallTenant('a'), null);
});

function memoryStorage() {
  const values = new Map();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    values,
  };
}

const registration = {
  tenant: { id: 'tenant-a', slug: 'academy' },
  admin: { name: 'Admin A', email: 'a@example.test', role: 'tenant_admin', password: 'secret' },
};

test('registration identity survives closing the original tab and opening a new one', () => {
  const localStorage = memoryStorage();
  const firstTab = load('tenant-onboarding', { localStorage, sessionStorage: memoryStorage() });
  firstTab.rememberTenant(registration);
  const newTab = load('tenant-onboarding', { localStorage, sessionStorage: memoryStorage() });
  assert.equal(newTab.recallTenant('tenant-a').admin.email, 'a@example.test');
  assert.equal(newTab.recallTenant('tenant-b'), null);
  assert.doesNotMatch([...localStorage.values.values()][0], /password|secret/);
});

test('existing session data migrates to persistent storage without requiring another registration', () => {
  const sessionStorage = memoryStorage();
  const localStorage = memoryStorage();
  sessionStorage.setItem('lumeno:tenant-onboarding:tenant-a', JSON.stringify(registration));
  const oldTab = load('tenant-onboarding', { localStorage, sessionStorage });
  assert.equal(oldTab.recallTenant('tenant-a').admin.name, 'Admin A');
  const newTab = load('tenant-onboarding', { localStorage, sessionStorage: memoryStorage() });
  assert.equal(newTab.recallTenant('tenant-a').admin.name, 'Admin A');
  assert.doesNotMatch([...localStorage.values.values()][0], /password|secret/);
});

test('corrupt or mismatched cache cannot supply another tenant admin', () => {
  const localStorage = memoryStorage();
  const api = load('tenant-onboarding', { localStorage, sessionStorage: memoryStorage() });
  for (const value of ['{invalid', JSON.stringify(registration), JSON.stringify({ ...registration, tenant: { id: 'tenant-b', slug: 'b' }, admin: { ...registration.admin, role: 'super_admin' } })]) {
    localStorage.setItem('lumeno:tenant-onboarding:tenant-b', value);
    assert.equal(api.recallTenant('tenant-b'), null);
  }
});

test('tenant slug comes from the exact ID even when equal names span multiple API pages', async () => {
  const calls = [];
  const signal = new AbortController().signal;
  const api = load('tenant-details', {}, { '@/lib/api': { fetchApi: async (url, options) => {
    calls.push(url);
    assert.equal(options.signal, signal);
    const query = new URL(url, 'http://local').searchParams;
    assert.equal(query.get('search'), 'Same Academy');
    assert.equal(query.get('limit'), '100');
    return { data: {
      items: query.get('page') === '1' ? [{ id: 'other', name: 'Same Academy', slug: 'wrong-slug' }] : [{ id: 'wanted', name: 'Same Academy', slug: 'correct-slug' }],
      pagination: { totalPages: 2 },
    } };
  } } });
  assert.equal((await api.findTenantSummary('wanted', 'Same Academy', signal)).slug, 'correct-slug');
  assert.equal(calls.length, 2);
});

test('a missing tenant never falls back to a same-name tenant', async () => {
  const api = load('tenant-details', {}, { '@/lib/api': { fetchApi: async () => ({ data: { items: [{ id: 'other', name: 'Same Academy', slug: 'wrong' }], pagination: { totalPages: 1 } } }) } });
  assert.equal(await api.findTenantSummary('wanted', 'Same Academy'), null);
});

test('tenant list failures remain errors rather than fabricated identity', async () => {
  const api = load('tenant-details', {}, { '@/lib/api': { fetchApi: async () => { throw new Error('Forbidden'); } } });
  await assert.rejects(api.findTenantSummary('wanted', 'Same Academy'), /Forbidden/);
});

test('tenant access status does not depend on subscription status', () => {
  const api = load('tenant-status', {}, { '@/lib/api': {} });
  assert.equal(api.tenantDisplayStatus('ACTIVE'), 'ACTIVE');
  assert.equal(api.tenantDisplayStatus('SUSPENDED'), 'SUSPENDED');
  assert.equal(api.tenantDisplayStatus('trial'), null);
});

for (const status of ['ACTIVE', 'SUSPENDED']) {
  test(`${status} only updates tenant access without touching subscriptions or invoices`, async () => {
    const calls = [];
    const api = load('tenant-status', {}, { '@/lib/api': { fetchApi: async (url, options) => calls.push([url, options.method, JSON.parse(options.body).status]) } });
    await api.changeTenantStatus('tenant-a', status);
    assert.deepEqual(calls, [['/tenants/tenant-a/status', 'PATCH', status]]);
  });
}

test('failed access update propagates the server error', async () => {
  const api = load('tenant-status', {}, { '@/lib/api': { fetchApi: async () => { throw new Error('Access failed'); } } });
  await assert.rejects(api.changeTenantStatus('a', 'ACTIVE'), /Access failed/);
});

test('payment presentation preserves paid and treats overdue as unpaid, excluding canceled', () => {
  const api = load('tenant-invoices', {}, { '@/lib/api': {} });
  assert.equal(api.paymentStatus('unpaid'), 'unpaid');
  assert.equal(api.paymentStatus('overdue'), 'unpaid');
  assert.equal(api.paymentStatus('paid'), 'paid');
  assert.equal(api.paymentStatus('canceled'), null);
  assert.equal(api.paymentStatus('unknown'), null);
  assert.equal(api.formatPaymentDate(null), '—');
  assert.equal(api.formatPaymentDate('invalid'), '—');
  assert.match(api.formatPaymentDate('2026-09-17T00:00:00Z'), /17.*Sep.*2026/);
});

test('mark paid targets the chosen invoice and refuses paid or canceled invoices', async () => {
  const calls = [];
  const api = load('tenant-invoices', {}, { '@/lib/api': { fetchApi: async (url, options) => calls.push([url, options.method]) } });
  for (const status of ['paid', 'canceled']) await assert.rejects(api.markTenantInvoicePaid({ id: 'closed', status }), /Hanya tagihan unpaid/);
  await api.markTenantInvoicePaid({ id: 'chosen', status: 'unpaid' });
  await api.markTenantInvoicePaid({ id: 'late', status: 'overdue' });
  assert.deepEqual(calls, [['/invoices/chosen/mark-paid', 'PATCH'], ['/invoices/late/mark-paid', 'PATCH']]);
});
