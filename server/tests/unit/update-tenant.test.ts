import { describe, it, expect, beforeEach } from 'vitest';
import { UpdateTenantUseCase } from '@/application/use-cases/UpdateTenantUseCase';
import { CreateTenantWithAdminUseCase } from '@/application/use-cases/CreateTenantWithAdminUseCase';
import {
  createFakeStore,
  FakeTenantRepository,
  FakeUserRepository,
  type FakeStore,
} from '../helpers/fakeRepositories';

describe('Use Case Baru: UpdateTenantUseCase (aksi Edit di Tenant Management)', () => {
  let store: FakeStore;
  let updateUseCase: UpdateTenantUseCase;
  let tenantId: string;

  beforeEach(async () => {
    store = createFakeStore();
    const tenantRepo = new FakeTenantRepository(store) as any;
    updateUseCase = new UpdateTenantUseCase(tenantRepo);

    const createUseCase = new CreateTenantWithAdminUseCase(tenantRepo, new FakeUserRepository(store) as any);
    const { tenant } = await createUseCase.execute({
      name: 'X Academy', slug: 'x-academy', description: 'Deskripsi lama',
      adminName: 'Budi', adminEmail: 'admin@x.test', adminPassword: 'rahasia123',
    });
    tenantId = tenant.id;
  });

  it('partial update: ubah name doang, logoUrl/description/slug gak ikut kesentuh', async () => {
    const updated = await updateUseCase.execute(tenantId, { name: 'X Academy Baru' });

    expect(updated.name).toBe('X Academy Baru');
    expect(updated.slug).toBe('x-academy'); // slug gak ada di UpdateTenantInput - gak bisa diubah lewat sini
    expect(updated.description).toBe('Deskripsi lama'); // gak dikirim, gak berubah
  });

  it('bisa update banyak field sekaligus', async () => {
    const updated = await updateUseCase.execute(tenantId, {
      logoUrl: 'https://example.com/new-logo.png',
      description: 'Deskripsi baru',
    });

    expect(updated.logoUrl).toBe('https://example.com/new-logo.png');
    expect(updated.description).toBe('Deskripsi baru');
  });

  it('melempar error 404 kalau tenantId gak ketemu', async () => {
    await expect(
      updateUseCase.execute('tenant-id-ngasal', { name: 'X' })
    ).rejects.toMatchObject({ statusCode: 404 });
  });
});
