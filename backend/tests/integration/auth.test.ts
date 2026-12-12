import request from 'supertest';
import { createApp } from '../../src/app';
import { createDb } from '../../src/config/db';
import { env } from '../../src/config/env';
import { createContainer } from '../../src/container';
import { resetDb } from '../helpers/dbTestHelpers';

describe('Auth endpoints (/api/auth)', () => {
  const db = createDb(env.DATABASE_URL);
  const container = createContainer(db);
  const app = createApp(container);

  beforeEach(async () => {
    await resetDb(db);
  });

  afterAll(async () => {
    await db.destroy();
  });

  describe('POST /api/auth/register', () => {
    it('registers a user with role user and never returns password_hash', async () => {
      const res = await request(app).post('/api/auth/register').send({
        name: '  Alice Example  ',
        email: 'ALICE@Example.com',
        password: 'password123',
      });

      expect(res.status).toBe(201);
      expect(res.body).toEqual({
        user: {
          id: expect.any(String),
          name: 'Alice Example',
          email: 'alice@example.com',
          phone: null,
          role: 'user',
        },
      });
      expect(res.body.user.passwordHash).toBeUndefined();
      expect(res.body.user.password_hash).toBeUndefined();
    });

    it('prevents privilege escalation when role is supplied in the body', async () => {
      const res = await request(app).post('/api/auth/register').send({
        name: 'Mallory',
        email: 'mallory@example.com',
        password: 'password123',
        role: 'admin',
      });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('returns 400 VALIDATION_ERROR on invalid registration fields', async () => {
      const res = await request(app).post('/api/auth/register').send({
        name: 'A',
        email: 'not-an-email',
        password: 'short',
      });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      expect(Array.isArray(res.body.error.details)).toBe(true);
    });

    it('returns 409 EMAIL_ALREADY_EXISTS on duplicate email (case-insensitive)', async () => {
      await request(app).post('/api/auth/register').send({
        name: 'Alice',
        email: 'alice@example.com',
        password: 'password123',
      });

      const dup = await request(app).post('/api/auth/register').send({
        name: 'Alice Two',
        email: 'ALICE@example.com',
        password: 'password123',
      });

      expect(dup.status).toBe(409);
      expect(dup.body).toEqual({
        error: {
          code: 'EMAIL_ALREADY_EXISTS',
          message: expect.any(String),
        },
      });
    });
  });

  describe('POST /api/auth/login', () => {
    beforeEach(async () => {
      await request(app).post('/api/auth/register').send({
        name: 'Bob',
        email: 'bob@example.com',
        password: 'secure-password',
      });
    });

    it('returns 200 with JWT token and public user on valid credentials', async () => {
      const res = await request(app).post('/api/auth/login').send({
        email: 'BOB@example.com',
        password: 'secure-password',
      });

      expect(res.status).toBe(200);
      expect(res.body).toEqual({
        token: expect.any(String),
        user: {
          id: expect.any(String),
          name: 'Bob',
          email: 'bob@example.com',
          phone: null,
          role: 'user',
        },
      });
      expect(res.body.user.passwordHash).toBeUndefined();
      expect(res.body.user.password_hash).toBeUndefined();
    });

    it('returns 401 INVALID_CREDENTIALS for unknown email and wrong password', async () => {
      const unknown = await request(app).post('/api/auth/login').send({
        email: 'unknown@example.com',
        password: 'secure-password',
      });
      const wrongPass = await request(app).post('/api/auth/login').send({
        email: 'bob@example.com',
        password: 'wrong-password',
      });

      expect(unknown.status).toBe(401);
      expect(wrongPass.status).toBe(401);
      expect(unknown.body.error.code).toBe('INVALID_CREDENTIALS');
      expect(wrongPass.body.error.code).toBe('INVALID_CREDENTIALS');
    });
  });
});
