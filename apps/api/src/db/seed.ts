import 'dotenv/config';
import { eq } from 'drizzle-orm';
import { db, pool } from './client';
import { organizations, users } from './schema';
import { hashPassword } from '../common/crypto';
import { seedNorthstarOrganization } from './seed-template';

async function main() {
  const email = (process.env.BOOTSTRAP_ADMIN_EMAIL ?? 'admin@forgerp.local').toLowerCase();
  const password = process.env.BOOTSTRAP_ADMIN_PASSWORD ?? 'change-me';
  if (process.env.NODE_ENV === 'production' && password === 'change-me') {
    throw new Error('BOOTSTRAP_ADMIN_PASSWORD must be changed before seeding outside local development');
  }
  const passwordHash = await hashPassword(password);

  let [admin] = await db.select().from(users).where(eq(users.email, email)).limit(1);
  if (!admin) {
    [admin] = await db
      .insert(users)
      .values({ email, passwordHash, fullName: 'Administrator', status: 'active' })
      .returning();
  } else {
    [admin] = await db
      .update(users)
      .set({ passwordHash, status: 'active', updatedAt: new Date() })
      .where(eq(users.id, admin.id))
      .returning();
  }

  const businessIdentifier = 'NORTHSTAR-FURNITURE';
  let [organization] = await db
    .select()
    .from(organizations)
    .where(eq(organizations.businessIdentifier, businessIdentifier))
    .limit(1);
  if (!organization) {
    [organization] = await db
      .insert(organizations)
      .values({
        name: 'Northstar Furniture Works',
        businessIdentifier,
        baseCurrency: 'BDT',
        timezone: 'Asia/Dhaka',
      })
      .returning();
  }

  await seedNorthstarOrganization(organization, admin, {
    passwordHash,
    includeLocalDemoUsers: true,
  });

  console.log(`Seed complete. Organization: ${organization.name}`);
  console.log(`Bootstrap logins (all use ${password}): ${email}, warehouse@forgerp.local, viewer@forgerp.local`);
}

main()
  .catch((error) => {
    console.error('Seed failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });
