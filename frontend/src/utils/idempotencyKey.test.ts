import { describe, expect, it } from 'vitest';
import { createIdempotencyKey } from './idempotencyKey';

describe('createIdempotencyKey', () => {
  it('generates a valid 8-128 char idempotency key matching backend pattern', () => {
    const k1 = createIdempotencyKey();
    const k2 = createIdempotencyKey();
    expect(k1).toMatch(/^[A-Za-z0-9_.:-]{8,128}$/);
    expect(k2).toMatch(/^[A-Za-z0-9_.:-]{8,128}$/);
    expect(k1).not.toBe(k2);
  });
});
