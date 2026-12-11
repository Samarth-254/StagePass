import { NextFunction, Request, RequestHandler, Response } from 'express';
import { ZodSchema } from 'zod';
import { ValidationError } from '../errors/AppError';

export type ValidationTarget = 'body' | 'query' | 'params';

/**
 * Validates and coerces a request segment (body, query, or params) against a Zod schema,
 * forwarding a ValidationError with field-level details on failure.
 */
export function validate<T>(
  schema: ZodSchema<T>,
  target: ValidationTarget = 'body',
): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction): void => {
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
