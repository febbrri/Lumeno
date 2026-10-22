import { reset } from "drizzle-seed";
import { db } from "./index";
import * as schema from "./schema";
import bcrypt from "bcrypt";
import { randomUUID } from "node:crypto";

async function main() {
  if (!db) {
    console.error("❌ Database connection is not available. Check your DATABASE_URL environment variable.");
    process.exit(1);
  }

  console.log("🧹 Resetting database tables...");
  await reset(db, schema);

  console.log("🌱 Inserting initial seed data with UUIDs...");
  const hashedPassword = await bcrypt.hash("password123", 10);

  const lumenoTenantId = randomUUID();
  const xacademyTenantId = randomUUID();

  const joshuaUserId = randomUUID();
  const xadminUserId = randomUUID();
  const xteacherUserId = randomUUID();

  await db.insert(schema.tenants).values([
    {
      id: lumenoTenantId,
      name: "Lumeno HQ",
      slug: "lumeno-hq",
      status: "ACTIVE",
    },
    {
      id: xacademyTenantId,
      name: "XAcademy",
      slug: "xacademy",
      status: "ACTIVE",
    },
  ]);

  await db.insert(schema.users).values([
    {
      id: joshuaUserId,
      tenantId: lumenoTenantId,
      name: "Joshua Siahaan",
      email: "joshua@lumeno.test",
      passwordHash: hashedPassword,
      role: "super_admin",
    },
    {
      id: xadminUserId,
      tenantId: xacademyTenantId,
      name: "Admin XAcademy",
      email: "admin@xacademy.test",
      passwordHash: hashedPassword,
      role: "tenant_admin",
    },
    {
      id: xteacherUserId,
      tenantId: xacademyTenantId,
      name: "Guru XAcademy",
      email: "teacher@xacademy.test",
      passwordHash: hashedPassword,
      role: "teacher",
    },
  ]);

  console.log("🌱 Inserting Kategori A - Limitasi & Kuota features...");

  await db.insert(schema.features).values([
    {
      id: randomUUID(),
      code: "MAX_ACTIVE_STUDENTS",
      name: "Maksimal Siswa Aktif",
      description: "Batas jumlah enrollment dengan status active. -1 = unlimited.",
      type: "quantity",
    },
    {
      id: randomUUID(),
      code: "MAX_COURSES",
      name: "Maksimal Course",
      description: "Batas maksimal pembuatan Course yang ditarik dari Strapi. -1 = unlimited.",
      type: "quantity",
    },
    {
      id: randomUUID(),
      code: "MAX_ADMIN_ROLES",
      name: "Maksimal Akun Internal Tenant",
      description: "Batas maksimal akun internal Tenant (role Mentor, Teacher, atau Admin). -1 = unlimited.",
      type: "quantity",
    },
    {
      id: randomUUID(),
      code: "STORAGE_LIMIT_GB",
      name: "Batas Penyimpanan (GB)",
      description: "Batas alokasi penyimpanan file. -1 = unlimited.",
      type: "quantity",
    },
  ]);

  console.log("✅ Seed data inserted successfully!");
  console.log(`   - Tenant 1: Lumeno (ID: ${lumenoTenantId})`);
  console.log(`     └ Superadmin: Joshua Siahaan (ID: ${joshuaUserId}, Email: joshua@lumeno.test)`);
  console.log(`   - Tenant 2: XAcademy (ID: ${xacademyTenantId})`);
  console.log(`     ├ Admin: Admin XAcademy (ID: ${xadminUserId}, Email: admin@xacademy.test)`);
  console.log(`     └ Guru: Guru XAcademy (ID: ${xteacherUserId}, Email: teacher@xacademy.test)`);
  console.log("   - Default Password: password123");

  process.exit(0);
}

main().catch((err) => {
  console.error("❌ Seeding failed:", err);
  process.exit(1);
});
