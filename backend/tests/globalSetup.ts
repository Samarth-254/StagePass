import dotenv from 'dotenv';
import path from 'path';
import { createDb } from '../src/config/db';
import { assertSafeTestDatabase } from './helpers/dbSafetyGuard';

export default async function globalSetup(): Promise<void> {
  const isUnitOnly = process.argv.includes('unit') && !process.argv.includes('integration');
  if (isUnitOnly) {
    return;
  }

  const devParsed = dotenv.config({ path: path.resolve(__dirname, '../.env') }).parsed;
  dotenv.config({ path: path.resolve(__dirname, '../.env.test') });
  dotenv.config({ path: path.resolve(__dirname, '../.env.test.local'), override: true });

  const testUrl = process.env.DATABASE_URL;
  assertSafeTestDatabase(devParsed?.DATABASE_URL, testUrl);

  const migrationUrl = process.env.DATABASE_URL_DIRECT || testUrl!;
  const db = createDb(migrationUrl);
  try {
    await db.migrate.latest({
      directory: path.resolve(__dirname, '../migrations'),
      extension: 'ts',
    });
  } finally {
    await db.destroy();
  }
}
