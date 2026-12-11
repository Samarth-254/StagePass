import dotenv from 'dotenv';
import path from 'path';
import { createDb } from '../config/db';
import { env } from '../config/env';
import { EventModel } from '../models/event.model';
import { UserModel } from '../models/user.model';
import { SystemClock } from '../utils/clock';
import { seedDemoEvents } from './seedDemo';

dotenv.config();
dotenv.config({ path: path.resolve(process.cwd(), '.env.test') });
dotenv.config({ path: path.resolve(process.cwd(), '.env.test.local'), override: true });

async function main(): Promise<void> {
  const demoEmail = env.DEMO_USER_EMAIL ?? 'demo@example.com';
  const demoPassword = env.DEMO_USER_PASSWORD ?? 'demo-password-123';

  const db = createDb(env.DATABASE_URL);
  try {
    const eventModel = new EventModel(db);
    const userModel = new UserModel(db);
    const clock = new SystemClock();

    const result = await seedDemoEvents(eventModel, userModel, clock, {
      email: demoEmail,
      password: demoPassword,
      bcryptSaltRounds: env.BCRYPT_SALT_ROUNDS,
    });

    console.log(
      `Demo seed complete: ${result.eventsCreated} events created, demo user ${
        result.demoUserCreated ? 'created' : 'already exists'
      } (${demoEmail}).`,
    );
  } finally {
    await db.destroy();
  }
}

main().catch((err) => {
  console.error('Failed to seed demo data:', err);
  process.exit(1);
});
