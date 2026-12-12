import { assertSafeTestDatabase } from '../helpers/dbSafetyGuard';

describe('assertSafeTestDatabase', () => {
  it('allows different database name on the same host', () => {
    expect(() =>
      assertSafeTestDatabase(
        'postgresql://user:secret@db.example.com:5432/neondb?sslmode=require',
        'postgresql://user:secret@db.example.com:5432/neondb_test?sslmode=require',
      ),
    ).not.toThrow();
  });

  it('allows same database name on a different host', () => {
    expect(() =>
      assertSafeTestDatabase(
        'postgresql://user:secret@prod.example.com:5432/appdb',
        'postgresql://user:secret@localhost:5432/appdb',
      ),
    ).not.toThrow();
  });

  it('allows when devUrl is missing as long as testUrl is valid', () => {
    expect(() =>
      assertSafeTestDatabase(undefined, 'postgresql://postgres:postgres@localhost:5432/app_test'),
    ).not.toThrow();
  });

  it('aborts when testUrl matches devUrl host and database name without leaking credentials', () => {
    let caught: unknown;
    try {
      assertSafeTestDatabase(
        'postgresql://neondb_owner:super-secret-pw@ep-host.neon.tech/neondb?sslmode=require',
        'postgresql://neondb_owner:super-secret-pw@ep-host.neon.tech/neondb?sslmode=require',
      );
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(Error);
    const msg = (caught as Error).message;
    expect(msg).toMatch(/refusing to run tests/i);
    expect(msg).not.toContain('super-secret-pw');
    expect(msg).not.toContain('neondb_owner');
  });

  it('aborts when testUrl is missing or malformed', () => {
    expect(() => assertSafeTestDatabase('postgresql://localhost/dev', undefined)).toThrow(
      /missing/i,
    );
    expect(() => assertSafeTestDatabase('postgresql://localhost/dev', '')).toThrow(/missing/i);
    expect(() => assertSafeTestDatabase('postgresql://localhost/dev', 'not-a-url')).toThrow(
      /invalid/i,
    );
    expect(() =>
      assertSafeTestDatabase('not-a-dev-url', 'postgresql://localhost/test'),
    ).toThrow(/invalid/i);
  });
});
