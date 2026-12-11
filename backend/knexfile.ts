import dotenv from 'dotenv';
import path from 'path';
import type { Knex } from 'knex';

dotenv.config();
dotenv.config({ path: path.resolve(process.cwd(), '.env.test') });
dotenv.config({ path: path.resolve(process.cwd(), '.env.test.local'), override: true });

function buildConnection(url: string | undefined): Knex.PgConnectionConfig | string | undefined {
  if (!url) return undefined;
  if (url.includes('sslmode=require')) {
    return {
      connectionString: url,
      ssl: { rejectUnauthorized: false },
    };
  }
  return url;
}

const migrationConnection = () =>
  buildConnection(process.env.DATABASE_URL_DIRECT || process.env.DATABASE_URL);

const sharedConfig: Omit<Knex.Config, 'connection'> = {
  client: 'pg',
  migrations: {
    directory: './migrations',
    extension: 'ts',
  },
  seeds: {
    directory: './seeds',
    extension: 'ts',
  },
  pool: {
    min: 0,
    max: 10,
  },
  acquireConnectionTimeout: 15000,
};

const config: Record<'development' | 'test' | 'production', Knex.Config> = {
  development: {
    ...sharedConfig,
    connection: migrationConnection(),
  },
  test: {
    ...sharedConfig,
    connection: migrationConnection(),
  },
  production: {
    ...sharedConfig,
    connection: migrationConnection(),
  },
};

export default config;
