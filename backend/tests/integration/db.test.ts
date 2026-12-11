import { checkDatabaseConnection, createDb } from '../../src/config/db';
import { env } from '../../src/config/env';
import { formatDbTarget, resetDb } from '../helpers/dbTestHelpers';

describe('Database connectivity', () => {
  const db = createDb(env.DATABASE_URL);

  beforeEach(async () => {
    await resetDb(db);
  });

  afterAll(async () => {
    await db.destroy();
  });

  it('connects to the test database and executes a health query', async () => {
    const isHealthy = await checkDatabaseConnection(db);
    if (!isHealthy) {
      const target = formatDbTarget(env.DATABASE_URL);
      throw new Error(
        `Test database unreachable (${target}), check DATABASE_URL in backend/.env.test.local`,
      );
    }

    expect(isHealthy).toBe(true);
  });
});
