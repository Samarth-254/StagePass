import { NextFunction, Request, RequestHandler, Response } from 'express';
import { ZodSchema } from 'zod';
import { ValidationError } from '../errors/AppError';

export type ValidationTarget = 'body' | 'query' | 'params';

function containsNullByte(value: unknown): boolean {
  if (typeof value === 'string') {
    return value.includes('\u0000');
  }
  if (Array.isArray(value)) {
    return value.some(containsNullByte);
  }
  if (value !== null && typeof value === 'object') {
    return Object.values(value).some(containsNullByte);
  }
  return false;
}

/**
 * Validates and coerces a request segment (body, query, or params) against a Zod schema,
 * forwarding a ValidationError with field-level details on failure.
 */
export function validate<T>(
  schema: ZodSchema<T>,
  target: ValidationTarget = 'body',
): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (containsNullByte(req[target])) {
      next(new ValidationError('Invalid control character in input'));
      return;
    }

    const result = schema.safeParse(req[target]);

    if (!result.success) {
      const details = result.error.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
      }));
      next(new ValidationError('Validation failed', details));
      return;
    }

    (req as unknown as Record<ValidationTarget, unknown>)[target] = result.data;
    next();
  };
}
