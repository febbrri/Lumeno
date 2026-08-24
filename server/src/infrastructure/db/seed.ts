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

  // Generate UUID v4
  const lumenoTenantId = randomUUID();
  const xacademyTenantId = randomUUID();

  const joshuaUserId = randomUUID();
  const xadminUserId = randomUUID();
  const xteacherUserId = randomUUID();

  // 1. Insert 2 Tenants: Lumeno & XAcademy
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

  // 2. Insert Users
  // - 1 Superadmin di Lumeno (Joshua Siahaan)
  // - 1 Admin Tenant di XAcademy
  // - 1 Guru di XAcademy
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
