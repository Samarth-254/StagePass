import { z } from 'zod';

/**
 * Shared pagination query fields supporting either classic `page`/`limit` or keyset `cursor`/`limit`.
 * Rejects requests that specify both `page` and `cursor`.
 */
export const paginationQueryFields = {
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  cursor: z.string().min(1).optional(),
};

export function validateExclusivePageOrCursor(
  data: { page?: number; cursor?: string },
  ctx: z.RefinementCtx,
): void {
  if (data.page !== undefined && data.cursor !== undefined) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['cursor'],
      message: 'Cannot specify both page and cursor pagination parameters',
    });
  }
}

export const cursorOrPageQuerySchema = z
  .object(paginationQueryFields)
  .superRefine(validateExclusivePageOrCursor);
