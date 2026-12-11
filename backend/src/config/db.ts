import knex, { Knex } from 'knex';

/**
 * Builds a pg connection config, enabling SSL when sslmode=require is present in the URL.
 */
export function buildPgConnection(connectionString: string): Knex.PgConnectionConfig | string {
  if (connectionString.includes('sslmode=require')) {
    return {
      connectionString,
      ssl: { rejectUnauthorized: false },
    };
  }
  return connectionString;
}

/**
 * Creates a Knex instance configured for PostgreSQL from a connection string.
 */
export function createDb(connectionString: string): Knex {
  return knex({
    client: 'pg',
    connection: buildPgConnection(connectionString),
    pool: {
      min: 0,
      max: 10,
    },
    acquireConnectionTimeout: 15000,
  });
}

/**
 * Performs a lightweight connectivity check against PostgreSQL.
 * Returns true if reachable, false otherwise.
 */
export async function checkDatabaseConnection(knexInstance: Knex): Promise<boolean> {
  try {
    await knexInstance.raw('SELECT 1');
    return true;
  } catch {
    return false;
  }
}
