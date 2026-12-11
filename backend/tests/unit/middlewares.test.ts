import { NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import { NotFoundError, ValidationError } from '../../src/errors/AppError';
import { notFound } from '../../src/middlewares/notFound';
import { validate } from '../../src/middlewares/validate';
import { asyncHandler } from '../../src/utils/asyncHandler';

describe('notFound middleware', () => {
  it('forwards a NotFoundError with method and path to next', () => {
    const req = { method: 'GET', originalUrl: '/api/missing' } as Request;
    const res = {} as Response;
    const next = jest.fn() as NextFunction;

    notFound(req, res, next);

    expect(next).toHaveBeenCalledTimes(1);
    const passedError = (next as jest.Mock).mock.calls[0][0];
    expect(passedError).toBeInstanceOf(NotFoundError);
    expect(passedError.message).toContain('/api/missing');
  });
});

describe('asyncHandler', () => {
  it('forwards rejected promises to next', async () => {
    const boom = new Error('async boom');
    const handler = asyncHandler(async () => {
      throw boom;
    });
    const next = jest.fn() as NextFunction;

    await handler({} as Request, {} as Response, next);

    expect(next).toHaveBeenCalledWith(boom);
  });

  it('does not call next with an error when the handler resolves', async () => {
    const handler = asyncHandler(async (_req, res) => {
      res.status(200);
    });
    const res = { status: jest.fn() } as unknown as Response;
    const next = jest.fn() as NextFunction;

    await handler({} as Request, res, next);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(next).not.toHaveBeenCalled();
  });
});

describe('validate middleware', () => {
  const schema = z.object({
    count: z.coerce.number().int().positive(),
    name: z.string().trim().min(1),
  });

  it('parses and assigns valid body data and calls next without error', () => {
    const middleware = validate(schema, 'body');
    const req = { body: { count: '5', name: '  Concert  ' } } as Request;
    const next = jest.fn() as NextFunction;

    middleware(req, {} as Response, next);

    expect(req.body).toEqual({ count: 5, name: 'Concert' });
    expect(next).toHaveBeenCalledWith();
  });

  it('supports validating query and params', () => {
    const queryMiddleware = validate(z.object({ page: z.coerce.number().int().min(1) }), 'query');
    const queryReq = { query: { page: '2' } } as unknown as Request;
    const queryNext = jest.fn() as NextFunction;

    queryMiddleware(queryReq, {} as Response, queryNext);

    expect(queryReq.query).toEqual({ page: 2 });
    expect(queryNext).toHaveBeenCalledWith();

    const paramsMiddleware = validate(z.object({ id: z.string().uuid() }), 'params');
    const validUuid = '11111111-1111-4111-8111-111111111111';
    const paramsReq = { params: { id: validUuid } } as unknown as Request;
    const paramsNext = jest.fn() as NextFunction;

    paramsMiddleware(paramsReq, {} as Response, paramsNext);

    expect(paramsReq.params).toEqual({ id: validUuid });
    expect(paramsNext).toHaveBeenCalledWith();
  });

  it('forwards a ValidationError with field details when validation fails', () => {
    const middleware = validate(schema, 'body');
    const req = { body: { count: '-3', name: '' } } as Request;
    const next = jest.fn() as NextFunction;

    middleware(req, {} as Response, next);

    expect(next).toHaveBeenCalledTimes(1);
    const err = (next as jest.Mock).mock.calls[0][0];
    expect(err).toBeInstanceOf(ValidationError);
    expect(err.details).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ path: 'count', message: expect.any(String) }),
        expect.objectContaining({ path: 'name', message: expect.any(String) }),
      ]),
    );
  });
});
