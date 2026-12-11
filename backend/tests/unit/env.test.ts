import { parseEnv } from '../../src/config/env';

describe('parseEnv', () => {
  const validEnv: Record<string, string | undefined> = {
    NODE_ENV: 'development',
    PORT: '4000',
    DATABASE_URL: 'postgresql://postgres:postgres@localhost:5432/event_booking',
    JWT_SECRET: 'a-very-long-and-secure-jwt-secret-key-32-chars',
    JWT_EXPIRES_IN: '1d',
    CORS_ORIGIN: 'http://localhost:5173',
    BCRYPT_SALT_ROUNDS: '12',
  };

  it('parses a valid env object and returns a frozen config', () => {
    const config = parseEnv(validEnv);

    expect(config).toEqual({
      NODE_ENV: 'development',
      PORT: 4000,
      DATABASE_URL: 'postgresql://postgres:postgres@localhost:5432/event_booking',
      JWT_SECRET: 'a-very-long-and-secure-jwt-secret-key-32-chars',
      JWT_EXPIRES_IN: '1d',
      CORS_ORIGIN: 'http://localhost:5173',
      BCRYPT_SALT_ROUNDS: 12,
    });
    expect(Object.isFrozen(config)).toBe(true);
  });

  it('coerces PORT from string to number', () => {
    const config = parseEnv({ ...validEnv, PORT: '8080' });

    expect(typeof config.PORT).toBe('number');
    expect(config.PORT).toBe(8080);
  });

  it('fails when DATABASE_URL is missing', () => {
    const envWithoutDb = { ...validEnv, DATABASE_URL: undefined };

    expect(() => parseEnv(envWithoutDb)).toThrow(/DATABASE_URL/);
  });

  it('fails when JWT_SECRET is missing', () => {
    const envWithoutJwt = { ...validEnv, JWT_SECRET: undefined };

    expect(() => parseEnv(envWithoutJwt)).toThrow(/JWT_SECRET/);
  });

  it('fails when CORS_ORIGIN is missing', () => {
    const envWithoutCors = { ...validEnv, CORS_ORIGIN: undefined };

    expect(() => parseEnv(envWithoutCors)).toThrow(/CORS_ORIGIN/);
  });

  it('fails when JWT_SECRET is shorter than 32 characters', () => {
    const envWithShortJwt = { ...validEnv, JWT_SECRET: 'too-short' };

    expect(() => parseEnv(envWithShortJwt)).toThrow(/JWT_SECRET/);
  });

  it('fails when NODE_ENV is invalid', () => {
    const envWithBadNodeEnv = { ...validEnv, NODE_ENV: 'staging' };

    expect(() => parseEnv(envWithBadNodeEnv)).toThrow(/NODE_ENV/);
  });

  it('fails when PORT is not a valid positive integer', () => {
    expect(() => parseEnv({ ...validEnv, PORT: 'not-a-number' })).toThrow(/PORT/);
    expect(() => parseEnv({ ...validEnv, PORT: '-5' })).toThrow(/PORT/);
  });

  it('lists all invalid or missing variables in a single error message', () => {
    const brokenEnv: Record<string, string | undefined> = {
      NODE_ENV: 'invalid',
      PORT: 'abc',
      JWT_SECRET: 'short',
    };

    expect(() => parseEnv(brokenEnv)).toThrow(
      /(?=.*NODE_ENV)(?=.*PORT)(?=.*DATABASE_URL)(?=.*JWT_SECRET)(?=.*CORS_ORIGIN)/s,
    );
  });
});
