import dotenv from 'dotenv';
import type { Knex } from 'knex';

dotenv.config();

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
};

const config: Record<'development' | 'test' | 'production', Knex.Config> = {
  development: {
    ...sharedConfig,
    connection: process.env.DATABASE_URL,
  },
  test: {
    ...sharedConfig,
    connection: process.env.DATABASE_URL,
  },
  production: {
    ...sharedConfig,
    connection: process.env.DATABASE_URL,
    pool: { min: 2, max: 10 },
  },
};

export default config;
