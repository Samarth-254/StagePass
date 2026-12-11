import dotenv from 'dotenv';
import path from 'path';
import { createDb } from '../config/db';
import { env } from '../config/env';
import { UserModel } from '../models/user.model';
import { seedAdmin } from './seedAdmin';

dotenv.config();
dotenv.config({ path: path.resolve(process.cwd(), '.env.test') });
dotenv.config({ path: path.resolve(process.cwd(), '.env.test.local'), override: true });

async function main(): Promise<void> {
  if (!env.ADMIN_NAME || !env.ADMIN_EMAIL || !env.ADMIN_PASSWORD) {
    throw new Error('ADMIN_NAME, ADMIN_EMAIL, and ADMIN_PASSWORD must be set to seed the admin.');
  }

  const db = createDb(env.DATABASE_URL);
  try {
    const userModel = new UserModel(db);
    const result = await seedAdmin(userModel, {
      name: env.ADMIN_NAME,
      email: env.ADMIN_EMAIL,
      password: env.ADMIN_PASSWORD,
      bcryptSaltRounds: env.BCRYPT_SALT_ROUNDS,
    });

    console.log(
      result.created
        ? `Admin seeded: ${result.user.email}`
        : `Admin already exists: ${result.user.email}`,
    );
  } finally {
    await db.destroy();
  }
}

main().catch((err) => {
  console.error('Failed to seed admin:', err);
  process.exit(1);
});
