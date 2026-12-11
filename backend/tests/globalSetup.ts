import dotenv from 'dotenv';
import path from 'path';
import { createDb } from '../src/config/db';

export default async function globalSetup(): Promise<void> {
  const isUnitOnly = process.argv.includes('unit') && !process.argv.includes('integration');
  if (isUnitOnly) {
    return;
  }

  dotenv.config({ path: path.resolve(__dirname, '../.env.test') });
  dotenv.config({ path: path.resolve(__dirname, '../.env.test.local'), override: true });

  const migrationUrl = process.env.DATABASE_URL_DIRECT || process.env.DATABASE_URL;
  if (!migrationUrl) {
    return;
  }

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
