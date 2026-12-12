import './loadEnv';
import { createDb } from '../config/db';
import { env } from '../config/env';
import { EventModel } from '../models/event.model';
import { UserModel } from '../models/user.model';
import { SystemClock } from '../utils/clock';
import { seedDemoEvents } from './seedDemo';

function parseCountArg(argv: string[]): number | undefined {
  const idx = argv.indexOf('--count');
  if (idx !== -1 && argv[idx + 1]) {
    const n = Number(argv[idx + 1]);
    if (Number.isInteger(n) && n > 0) return n;
  }
  const eq = argv.find((a) => a.startsWith('--count='));
  if (eq) {
    const n = Number(eq.split('=')[1]);
    if (Number.isInteger(n) && n > 0) return n;
  }
  return undefined;
}

async function main(): Promise<void> {
  const demoEmail = env.DEMO_USER_EMAIL ?? 'demo@example.com';
  const demoPassword = env.DEMO_USER_PASSWORD ?? 'demo-password-123';
  const count = parseCountArg(process.argv.slice(2));

  const db = createDb(env.DATABASE_URL);
  try {
    const eventModel = new EventModel(db);
    const userModel = new UserModel(db);
    const clock = new SystemClock();

    const result = await seedDemoEvents(
      eventModel,
      userModel,
      clock,
      {
        email: demoEmail,
        password: demoPassword,
        bcryptSaltRounds: env.BCRYPT_SALT_ROUNDS,
      },
      count ? { count } : undefined,
    );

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
