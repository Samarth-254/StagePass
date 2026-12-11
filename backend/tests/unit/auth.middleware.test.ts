import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { ForbiddenError, UnauthorizedError } from '../../src/errors/AppError';
import { createAuthenticate, authorize } from '../../src/middlewares/auth';
import { FakeUserModel } from '../helpers/FakeUserModel';

describe('authenticate middleware', () => {
  const jwtSecret = 'test-jwt-secret-key-at-least-32-chars-long';

  async function setup() {
    const userModel = new FakeUserModel();
    const user = await userModel.create({
      name: 'Alice',
      email: 'alice@example.com',
      passwordHash: 'hash',
      role: 'user',
    });
    const authenticate = createAuthenticate(userModel, jwtSecret);
    return { userModel, user, authenticate };
  }

  it('attaches req.user and calls next() for a valid Bearer token', async () => {
    const { user, authenticate } = await setup();
    const token = jwt.sign({ sub: user.id, role: user.role }, jwtSecret, { expiresIn: '1h' });
    const req = { headers: { authorization: `Bearer ${token}` } } as Request;
    const next = jest.fn() as NextFunction;

    await authenticate(req, {} as Response, next);

    expect(req.user).toEqual({ id: user.id, role: 'user' });
    expect(next).toHaveBeenCalledWith();
  });

  it('rejects requests with no Authorization header', async () => {
    const { authenticate } = await setup();
    const req = { headers: {} } as Request;
    const next = jest.fn() as NextFunction;

    await authenticate(req, {} as Response, next);

    expect((next as jest.Mock).mock.calls[0][0]).toBeInstanceOf(UnauthorizedError);
  });

  it('rejects requests with wrong auth scheme', async () => {
    const { authenticate } = await setup();
    const req = { headers: { authorization: 'Basic dXNlcjpwYXNz' } } as Request;
    const next = jest.fn() as NextFunction;

    await authenticate(req, {} as Response, next);

    expect((next as jest.Mock).mock.calls[0][0]).toBeInstanceOf(UnauthorizedError);
  });

  it('rejects garbage tokens', async () => {
    const { authenticate } = await setup();
    const req = { headers: { authorization: 'Bearer not.a.jwt' } } as Request;
    const next = jest.fn() as NextFunction;

    await authenticate(req, {} as Response, next);

    expect((next as jest.Mock).mock.calls[0][0]).toBeInstanceOf(UnauthorizedError);
  });

  it('rejects expired tokens', async () => {
    const { user, authenticate } = await setup();
    const expiredToken = jwt.sign({ sub: user.id, role: user.role }, jwtSecret, {
      expiresIn: -10,
    });
    const req = { headers: { authorization: `Bearer ${expiredToken}` } } as Request;
    const next = jest.fn() as NextFunction;

    await authenticate(req, {} as Response, next);

    expect((next as jest.Mock).mock.calls[0][0]).toBeInstanceOf(UnauthorizedError);
  });

  it('rejects tokens signed with a different secret', async () => {
    const { user, authenticate } = await setup();
    const foreignToken = jwt.sign(
      { sub: user.id, role: user.role },
      'different-secret-key-at-least-32-chars-long',
      { expiresIn: '1h' },
    );
    const req = { headers: { authorization: `Bearer ${foreignToken}` } } as Request;
    const next = jest.fn() as NextFunction;

    await authenticate(req, {} as Response, next);

    expect((next as jest.Mock).mock.calls[0][0]).toBeInstanceOf(UnauthorizedError);
  });

  it('rejects valid tokens when the user no longer exists in DB', async () => {
    const { authenticate } = await setup();
    const deletedUserToken = jwt.sign(
      { sub: '11111111-1111-4111-8111-111111111111', role: 'user' },
      jwtSecret,
      { expiresIn: '1h' },
    );
    const req = { headers: { authorization: `Bearer ${deletedUserToken}` } } as Request;
    const next = jest.fn() as NextFunction;

    await authenticate(req, {} as Response, next);

    expect((next as jest.Mock).mock.calls[0][0]).toBeInstanceOf(UnauthorizedError);
  });
});

describe('authorize middleware', () => {
  it('allows requests whose user role is included', () => {
    const middleware = authorize('admin');
    const req = { user: { id: 'u1', role: 'admin' } } as Request;
    const next = jest.fn() as NextFunction;

    middleware(req, {} as Response, next);

    expect(next).toHaveBeenCalledWith();
  });

  it('forwards ForbiddenError when user role is not allowed', () => {
    const middleware = authorize('admin');
    const req = { user: { id: 'u1', role: 'user' } } as Request;
    const next = jest.fn() as NextFunction;

    middleware(req, {} as Response, next);

    expect((next as jest.Mock).mock.calls[0][0]).toBeInstanceOf(ForbiddenError);
  });
});
