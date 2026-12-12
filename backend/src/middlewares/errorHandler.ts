import { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { AppError } from '../errors/AppError';

interface ErrorPayload {
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

function sendErrorResponse(
  res: Response,
  statusCode: number,
  code: string,
  message: string,
  details?: unknown,
): void {
  const payload: ErrorPayload = {
    error: {
      code,
      message,
      ...(details !== undefined ? { details } : {}),
    },
  };

  res.status(statusCode).json(payload);
}

/**
 * Global Express error-handling middleware that normalizes all errors into a single JSON shape
 * without leaking internal error messages or stack traces on unexpected failures.
 */
export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  if (err instanceof AppError) {
    sendErrorResponse(res, err.statusCode, err.code, err.message, err.details);
    return;
  }

  if (err instanceof ZodError) {
    const details = err.issues.map((issue) => ({
      path: issue.path.join('.'),
      message: issue.message,
    }));
    sendErrorResponse(res, 400, 'VALIDATION_ERROR', 'Validation failed', details);
    return;
  }

  if (isBodyParserError(err, 'entity.parse.failed')) {
    sendErrorResponse(res, 400, 'INVALID_JSON', 'Malformed JSON request body');
    return;
  }

  if (isBodyParserError(err, 'entity.too.large')) {
    sendErrorResponse(res, 413, 'PAYLOAD_TOO_LARGE', 'Request payload exceeds size limit');
    return;
  }

  if (hasPgErrorCode(err, '23505')) {
    sendErrorResponse(res, 409, 'CONFLICT', 'Resource already exists');
    return;
  }

  if (hasPgErrorCode(err, '22P02')) {
    sendErrorResponse(res, 400, 'VALIDATION_ERROR', 'Invalid identifier format');
    return;
  }

  if (hasPgErrorCode(err, '22021') || hasPgErrorCode(err, '22003')) {
    sendErrorResponse(res, 400, 'VALIDATION_ERROR', 'Invalid input value');
    return;
  }

  console.error('Unhandled error:', err);
  sendErrorResponse(res, 500, 'INTERNAL_SERVER_ERROR', 'Internal server error');
}

function hasPgErrorCode(err: unknown, pgCode: string): boolean {
  return (
    typeof err === 'object' &&
    err !== null &&
    'code' in err &&
    (err as { code?: unknown }).code === pgCode
  );
}

function isBodyParserError(err: unknown, errorType: string): boolean {
  return (
    typeof err === 'object' &&
    err !== null &&
    'type' in err &&
    (err as { type?: unknown }).type === errorType
  );
}
