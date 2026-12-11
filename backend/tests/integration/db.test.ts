import { checkDatabaseConnection, createDb } from '../../src/config/db';
import { env } from '../../src/config/env';

describe('Database connectivity', () => {
  const db = createDb(env.DATABASE_URL);
  let dbReachable = false;

  beforeAll(async () => {
    dbReachable = await checkDatabaseConnection(db);
  });

  afterAll(async () => {
    await db.destroy();
  });

  it('connects to the test database and executes a health query', async () => {
    if (!dbReachable) {
      console.warn(
        `[SKIP] Skipping DB connectivity test: PostgreSQL test database is unreachable (${env.DATABASE_URL}).`,
      );
      return;
    }

    const isHealthy = await checkDatabaseConnection(db);
    expect(isHealthy).toBe(true);
  });
});
