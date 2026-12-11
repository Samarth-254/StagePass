import knex, { Knex } from 'knex';
import { env } from './env';

/**
 * Creates a Knex instance configured for PostgreSQL from a connection string.
 */
export function createDb(connectionString: string): Knex {
  return knex({
    client: 'pg',
    connection: connectionString,
    pool: {
      min: 0,
      max: 10,
    },
    acquireConnectionTimeout: 3000,
  });
}

export const db: Knex = createDb(env.DATABASE_URL);

/**
 * Performs a lightweight connectivity check against PostgreSQL.
 * Returns true if reachable, false otherwise.
 */
export async function checkDatabaseConnection(knexInstance: Knex = db): Promise<boolean> {
  try {
    await knexInstance.raw('SELECT 1');
    return true;
  } catch {
    return false;
  }
}
