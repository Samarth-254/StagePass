import { Knex } from 'knex';

/**
 * Formats a PostgreSQL connection URL as `host/database` without exposing credentials.
 */
export function formatDbTarget(connectionString: string): string {
  try {
    const parsed = new URL(connectionString);
    const dbName = parsed.pathname.replace(/^\//, '') || '(default)';
    return `${parsed.host}/${dbName}`;
  } catch {
    return '(invalid connection URL)';
  }
}

/**
 * Truncates all user-defined tables in the public schema, restarting identities and cascading.
 */
export async function resetDb(db: Knex): Promise<void> {
  const result = await db.raw<{ rows: Array<{ tablename: string }> }>(
    `SELECT tablename FROM pg_tables
     WHERE schemaname = 'public'
       AND tablename NOT IN ('knex_migrations', 'knex_migrations_lock')`,
  );

  const tables = result.rows.map((row) => `"${row.tablename}"`);
  if (tables.length === 0) {
    return;
  }

  await db.raw(`TRUNCATE TABLE ${tables.join(', ')} RESTART IDENTITY CASCADE`);
}
