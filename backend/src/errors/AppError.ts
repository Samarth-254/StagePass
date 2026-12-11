/**
 * Base application error representing operational HTTP failures with a stable error code.
 */
export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details?: unknown;
  public readonly isOperational: boolean;

  constructor(
    statusCode: number,
    code: string,
    message: string,
    details?: unknown,
    isOperational = true,
  ) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    this.isOperational = isOperational;
    Object.setPrototypeOf(this, new.target.prototype);
    Error.captureStackTrace?.(this, this.constructor);
  }
}

/**
 * Raised when request input fails schema or domain validation (HTTP 400).
 */
export class ValidationError extends AppError {
  constructor(message = 'Validation failed', details?: unknown, code = 'VALIDATION_ERROR') {
    super(400, code, message, details);
  }
}

/**
 * Raised when authentication is missing or invalid (HTTP 401).
 */
export class UnauthorizedError extends AppError {
  constructor(message = 'Unauthorized', details?: unknown, code = 'UNAUTHORIZED') {
    super(401, code, message, details);
  }
}

/**
 * Raised when an authenticated caller lacks permission (HTTP 403).
 */
export class ForbiddenError extends AppError {
  constructor(message = 'Forbidden', details?: unknown, code = 'FORBIDDEN') {
    super(403, code, message, details);
  }
}

/**
 * Raised when a requested resource or route does not exist (HTTP 404).
 */
export class NotFoundError extends AppError {
  constructor(message = 'Resource not found', details?: unknown, code = 'NOT_FOUND') {
    super(404, code, message, details);
  }
}

/**
 * Raised when an operation conflicts with current state (HTTP 409).
 */
export class ConflictError extends AppError {
  constructor(message = 'Conflict', details?: unknown, code = 'CONFLICT') {
    super(409, code, message, details);
  }
}
