import { describe, it, expect, beforeEach } from 'vitest';
import bcrypt from 'bcrypt';
import { CreateTenantWithAdminUseCase } from '@/application/use-cases/CreateTenantWithAdminUseCase';
import { AppError } from '@/domain/errors';
import {
  createFakeStore,
  FakeTenantRepository,
  FakeUserRepository,
  type FakeStore,
} from '../helpers/fakeRepositories';

describe('Use Case 1: CreateTenantWithAdminUseCase', () => {
  let store: FakeStore;
  let useCase: CreateTenantWithAdminUseCase;

  beforeEach(() => {
    store = createFakeStore();
    useCase = new CreateTenantWithAdminUseCase(
      new FakeTenantRepository(store) as any,
      new FakeUserRepository(store) as any
    );
  });

  it('berhasil membuat tenant + admin yang saling terhubung (tenantId sama)', async () => {
    const result = await useCase.execute({
      name: 'X Academy',
      slug: 'x-academy',
      logoUrl: 'https://example.com/logo.png',
      description: 'Lembaga bimbel X',
      adminName: 'Budi Admin',
      adminEmail: 'admin@xacademy.test',
      adminPassword: 'rahasia123',
    });

    expect(result.tenant.slug).toBe('x-academy');
    expect(result.tenant.status).toBe('ACTIVE');
    expect(result.admin.tenantId).toBe(result.tenant.id);
    expect(result.admin.role).toBe('tenant_admin');
  });

  it('password admin TIDAK disimpan plaintext - tersimpan sebagai bcrypt hash yang valid', async () => {
    await useCase.execute({
      name: 'X Academy',
      slug: 'x-academy',
      adminName: 'Budi Admin',
      adminEmail: 'admin@xacademy.test',
      adminPassword: 'rahasia123',
    });

    const stored = store.usersByEmail.get('admin@xacademy.test')!;

    expect(stored.passwordHash).not.toBe('rahasia123');
    await expect(bcrypt.compare('rahasia123', stored.passwordHash)).resolves.toBe(true);
    await expect(bcrypt.compare('password-yang-salah', stored.passwordHash)).resolves.toBe(false);
  });

  it('menolak slug yang sudah dipakai tenant lain (409)', async () => {
    await useCase.execute({
      name: 'X Academy',
      slug: 'x-academy',
      adminName: 'Budi',
      adminEmail: 'admin@xacademy.test',
      adminPassword: 'rahasia123',
    });

    await expect(
      useCase.execute({
        name: 'X Academy Duplikat',
        slug: 'x-academy', // slug sama persis
        adminName: 'Lain',
        adminEmail: 'admin-lain@test.com',
        adminPassword: 'rahasia123',
      })
    ).rejects.toMatchObject({ statusCode: 409 } satisfies Partial<AppError>);
  });

  it('menolak email admin yang sudah terdaftar di tenant lain (409)', async () => {
    await useCase.execute({
      name: 'X Academy',
      slug: 'x-academy',
      adminName: 'Budi',
      adminEmail: 'admin@xacademy.test',
      adminPassword: 'rahasia123',
    });

    await expect(
      useCase.execute({
        name: 'Y Academy',
        slug: 'y-academy',
        adminName: 'Lain',
        adminEmail: 'admin@xacademy.test', // email sama persis
        adminPassword: 'rahasia123',
      })
    ).rejects.toMatchObject({ statusCode: 409 });
  });
});
