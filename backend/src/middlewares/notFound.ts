import { NextFunction, Request, Response } from 'express';
import { NotFoundError } from '../errors/AppError';

/**
 * Catch-all middleware for unmatched routes; forwards a NotFoundError to the error handler.
 */
export function notFound(req: Request, _res: Response, next: NextFunction): void {
  next(new NotFoundError(`Route ${req.method} ${req.originalUrl} not found`));
}
