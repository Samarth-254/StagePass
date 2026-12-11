import { NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import { NotFoundError, ValidationError } from '../../src/errors/AppError';
import { errorHandler } from '../../src/middlewares/errorHandler';

function createMockResponse() {
  const res = {
    status: jest.fn().mockReturnThis(),
    json: jest.fn().mockReturnThis(),
  } as unknown as Response;
  return res;
}

describe('errorHandler', () => {
  const req = {} as Request;
  const next = jest.fn() as NextFunction;

  it('maps AppError with details to its statusCode and standard error shape', () => {
    const res = createMockResponse();
    const err = new ValidationError('Bad input', [{ path: 'email', message: 'Invalid email' }]);

    errorHandler(err, req, res, next);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Bad input',
        details: [{ path: 'email', message: 'Invalid email' }],
      },
    });
  });

  it('maps AppError without details without adding an empty details field', () => {
    const res = createMockResponse();
    const err = new NotFoundError('Event not found');

    errorHandler(err, req, res, next);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({
      error: {
        code: 'NOT_FOUND',
        message: 'Event not found',
      },
    });
  });

  it('maps ZodError to 400 VALIDATION_ERROR with field-level details', () => {
    const res = createMockResponse();
    const schema = z.object({
      email: z.string().email(),
      age: z.number().int().positive(),
    });

    const parsed = schema.safeParse({ email: 'bad', age: -1 });
    if (parsed.success) {
      throw new Error('Expected schema validation to fail');
    }

    errorHandler(parsed.error, req, res, next);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Validation failed',
        details: expect.arrayContaining([
          expect.objectContaining({ path: 'email', message: expect.any(String) }),
          expect.objectContaining({ path: 'age', message: expect.any(String) }),
        ]),
      },
    });
  });

  it('maps unknown errors to 500 and never leaks stack or original message', () => {
    const res = createMockResponse();
    const consoleSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
    const secretMessage = 'FATAL: password authentication failed for user postgres';
    const err = new Error(secretMessage);

    errorHandler(err, req, res, next);

    expect(res.status).toHaveBeenCalledWith(500);
    const payload = (res.json as jest.Mock).mock.calls[0][0];
    expect(payload).toEqual({
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message: 'Internal server error',
      },
    });

    const serialized = JSON.stringify(payload);
    expect(serialized).not.toContain(secretMessage);
    expect(serialized).not.toContain('errorHandler.test.ts');
    expect(consoleSpy).toHaveBeenCalled();

    consoleSpy.mockRestore();
  });
});
