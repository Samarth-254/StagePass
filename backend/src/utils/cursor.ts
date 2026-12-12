import { z } from 'zod';
import { ValidationError } from '../errors/AppError';

export interface DecodedCursor {
  sortKey: string;
  id: string;
}

const ISO_UTC_MICRO_REGEX = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?Z$/;
const BASE64URL_REGEX = /^[A-Za-z0-9_-]+$/;

const cursorSchema = z
  .object({
    v: z.literal(1),
    s: z
      .string()
      .regex(ISO_UTC_MICRO_REGEX)
      .refine((val) => !Number.isNaN(Date.parse(val))),
    id: z.string().uuid(),
  })
  .strict();

/**
 * Encodes a keyset pagination cursor as versioned base64url JSON.
 */
export function encodeCursor(cursor: DecodedCursor): string {
  const payload = { v: 1 as const, s: cursor.sortKey, id: cursor.id };
  return Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
}

/**
 * Decodes and strictly validates an opaque pagination cursor.
 * Throws 400 INVALID_CURSOR if tampered, malformed, or wrong version.
 */
export function decodeCursor(raw: string): DecodedCursor {
  if (!raw || !BASE64URL_REGEX.test(raw)) {
    throw new ValidationError('Invalid or malformed pagination cursor', undefined, 'INVALID_CURSOR');
  }

  let parsedJson: unknown;
  try {
    const decoded = Buffer.from(raw, 'base64url').toString('utf8');
    parsedJson = JSON.parse(decoded);
  } catch {
    throw new ValidationError('Invalid or malformed pagination cursor', undefined, 'INVALID_CURSOR');
  }

  const result = cursorSchema.safeParse(parsedJson);
  if (!result.success) {
    throw new ValidationError('Invalid or malformed pagination cursor', undefined, 'INVALID_CURSOR');
  }

  return {
    sortKey: result.data.s,
    id: result.data.id,
  };
}
