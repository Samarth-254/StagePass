interface DbTarget {
  host: string;
  database: string;
}

function parseDbTarget(rawUrl: string, label: string): DbTarget {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error(`Invalid ${label} DATABASE_URL format. Refusing to run tests.`);
  }

  const host = parsed.hostname.toLowerCase();
  const database = parsed.pathname.replace(/^\/+/, '').toLowerCase();
  if (!host || !database) {
    throw new Error(`Invalid ${label} DATABASE_URL (missing host or database name).`);
  }

  return { host, database };
}

/**
 * Ensures the test database URL is configured and does not point to the same
 * host + database name as the development DATABASE_URL. Never includes credentials in errors.
 */
export function assertSafeTestDatabase(
  devUrl: string | undefined,
  testUrl: string | undefined,
): void {
  if (!testUrl || testUrl.trim() === '') {
    throw new Error(
      'Missing test DATABASE_URL. Configure backend/.env.test.local with a dedicated test database.',
    );
  }

  const testTarget = parseDbTarget(testUrl, 'test');

  if (!devUrl || devUrl.trim() === '') {
    return;
  }

  const devTarget = parseDbTarget(devUrl, 'dev');
  if (devTarget.host === testTarget.host && devTarget.database === testTarget.database) {
    throw new Error(
      `Refusing to run tests against the development database (${testTarget.host}/${testTarget.database}). Point backend/.env.test.local to a separate test database.`,
    );
  }
}
