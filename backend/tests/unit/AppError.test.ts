import {
  AppError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
  ValidationError,
} from '../../src/errors/AppError';

describe('AppError hierarchy', () => {
  it('constructs AppError with all properties and operational default', () => {
    const details = [{ field: 'email', message: 'Invalid' }];
    const error = new AppError(418, 'TEAPOT', 'I am a teapot', details);

    expect(error).toBeInstanceOf(Error);
    expect(error).toBeInstanceOf(AppError);
    expect(error.statusCode).toBe(418);
    expect(error.code).toBe('TEAPOT');
    expect(error.message).toBe('I am a teapot');
    expect(error.details).toEqual(details);
    expect(error.isOperational).toBe(true);
  });

  it('supports non-operational AppError', () => {
    const error = new AppError(500, 'FATAL', 'Fatal failure', undefined, false);

    expect(error.isOperational).toBe(false);
  });

  it('creates ValidationError with status 400 and VALIDATION_ERROR code', () => {
    const details = [{ path: 'name', message: 'Required' }];
    const error = new ValidationError('Invalid input', details);

    expect(error).toBeInstanceOf(AppError);
    expect(error).toBeInstanceOf(ValidationError);
    expect(error.statusCode).toBe(400);
    expect(error.code).toBe('VALIDATION_ERROR');
    expect(error.message).toBe('Invalid input');
    expect(error.details).toEqual(details);
    expect(error.isOperational).toBe(true);
  });

  it('creates UnauthorizedError with status 401 and UNAUTHORIZED code', () => {
    const error = new UnauthorizedError();

    expect(error).toBeInstanceOf(AppError);
    expect(error).toBeInstanceOf(UnauthorizedError);
    expect(error.statusCode).toBe(401);
    expect(error.code).toBe('UNAUTHORIZED');
    expect(error.message).toBe('Unauthorized');
  });

  it('creates ForbiddenError with status 403 and FORBIDDEN code', () => {
    const error = new ForbiddenError('Access denied');

    expect(error).toBeInstanceOf(AppError);
    expect(error).toBeInstanceOf(ForbiddenError);
    expect(error.statusCode).toBe(403);
    expect(error.code).toBe('FORBIDDEN');
    expect(error.message).toBe('Access denied');
  });

  it('creates NotFoundError with status 404 and NOT_FOUND code', () => {
    const error = new NotFoundError('Event not found');

    expect(error).toBeInstanceOf(AppError);
    expect(error).toBeInstanceOf(NotFoundError);
    expect(error.statusCode).toBe(404);
    expect(error.code).toBe('NOT_FOUND');
    expect(error.message).toBe('Event not found');
  });

  it('creates ConflictError with status 409 and CONFLICT code', () => {
    const error = new ConflictError('Email already exists');

    expect(error).toBeInstanceOf(AppError);
    expect(error).toBeInstanceOf(ConflictError);
    expect(error.statusCode).toBe(409);
    expect(error.code).toBe('CONFLICT');
    expect(error.message).toBe('Email already exists');
  });
});
