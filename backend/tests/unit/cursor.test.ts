import { ValidationError } from '../../src/errors/AppError';
import { decodeCursor, encodeCursor } from '../../src/utils/cursor';

describe('cursor utils', () => {
  const validId = '14284880-1111-4222-8333-444444444444';
  const validSortKey = '2026-12-25T13:30:00.123456Z';

  it('encodes and decodes a valid v1 cursor round-trip preserving microsecond precision', () => {
    const token = encodeCursor({ sortKey: validSortKey, id: validId });
    expect(typeof token).toBe('string');
    expect(token).not.toContain('+');
    expect(token).not.toContain('/');
    expect(token).not.toContain('=');

    const decoded = decodeCursor(token);
    expect(decoded).toEqual({ sortKey: validSortKey, id: validId });
  });

  it('rejects non-base64, tampered JSON, wrong version, missing fields, and wrong types with 400 INVALID_CURSOR', () => {
    const badInputs = [
      '',
      'not!valid!base64!',
      Buffer.from('not-json', 'utf8').toString('base64url'),
      Buffer.from(JSON.stringify({ v: 2, s: validSortKey, id: validId }), 'utf8').toString(
        'base64url',
      ),
      Buffer.from(JSON.stringify({ v: 1, id: validId }), 'utf8').toString('base64url'),
      Buffer.from(JSON.stringify({ v: 1, s: validSortKey, id: 'not-a-uuid' }), 'utf8').toString(
        'base64url',
      ),
      Buffer.from(JSON.stringify({ v: 1, s: 12345, id: validId }), 'utf8').toString('base64url'),
      Buffer.from(
        JSON.stringify({ v: 1, s: 'not-a-timestamp', id: validId }),
        'utf8',
      ).toString('base64url'),
      Buffer.from(
        JSON.stringify({ v: 1, s: validSortKey, id: validId, extra: 'tampered' }),
        'utf8',
      ).toString('base64url'),
    ];

    for (const bad of badInputs) {
      let caught: unknown;
      try {
        decodeCursor(bad);
      } catch (err) {
        caught = err;
      }
      expect(caught).toBeInstanceOf(ValidationError);
      expect((caught as ValidationError).statusCode).toBe(400);
      expect((caught as ValidationError).code).toBe('INVALID_CURSOR');
    }
  });
});
