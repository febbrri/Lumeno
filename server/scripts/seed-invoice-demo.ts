import { randomUUID } from 'crypto';
import bcrypt from 'bcrypt';
import 'dotenv/config';
import { db } from '../src/infrastructure/db/index';
import { tenants, users, plans, subscriptions } from '../src/infrastructure/db/schema';

async function main() {
  if (!db) {
    console.error('DATABASE_URL belum di-set. Cek file .env di folder server/.');
    process.exit(1);
  }

  console.log('Bikin data demo buat tes invoice...\n');

  const planId = randomUUID();
  await db.insert(plans).values({
    id: planId,
    name: 'Demo Plan',
    price: '150000.00',
    billingCycle: 'monthly',
    description: 'Plan khusus buat testing invoice',
  });

  const tenantId = randomUUID();
  const slug = 'tenant-demo-invoice-' + Date.now();
  await db.insert(tenants).values({
    id: tenantId,
    name: 'Tenant Demo Invoice',
    slug,
    status: 'ACTIVE',
  });

  const passwordHash = await bcrypt.hash('demo12345', 10);
  await db.insert(users).values({
    id: randomUUID(),
    tenantId,
    name: 'Joshua Siahaan',
    email: 'joshuasiahaan65@gmail.com',
    passwordHash,
    role: 'tenant_admin',
  });

  const startDate = new Date();
  const endDate = new Date();
  endDate.setMonth(endDate.getMonth() + 1);

  await db.insert(subscriptions).values({
  id: randomUUID(),
  tenantId,
  planId,
  status: 'active',
  priceSnapshot: '150000.00',
  billingCycleSnapshot: 'monthly',
  startDate,
  endDate,
});

  console.log('Selesai. Data yang kebentuk:');
  console.log('- Tenant  :', 'Tenant Demo Invoice (' + slug + ')');
  console.log('- Admin   : joshuasiahaan65@gmail.com');
  console.log('- Plan    : Demo Plan, Rp 150.000/bulan, status subscription: active');
  console.log('\ntenantId (pake ini buat POST /api/invoices):');
  console.log(tenantId);
  console.log('');
  
  process.stdout.write('', () => process.exit(0));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
