import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { ConflictError, UnauthorizedError } from '../../src/errors/AppError';
import { AuthService } from '../../src/services/auth.service';
import { FakeUserModel } from '../helpers/FakeUserModel';

describe('AuthService', () => {
  const jwtSecret = 'test-jwt-secret-key-at-least-32-chars-long';
  const jwtExpiresIn = '1h';
  const saltRounds = 4;

  function createService() {
    const userModel = new FakeUserModel();
    const service = new AuthService(userModel, {
      bcryptSaltRounds: saltRounds,
      jwtSecret,
      jwtExpiresIn,
    });
    return { service, userModel };
  }

  describe('register', () => {
    it('hashes password, forces role user, and returns public user without passwordHash', async () => {
      const { service, userModel } = createService();

      const result = await service.register({
        name: 'Alice Example',
        email: 'ALICE@Example.com',
        password: 'password123',
      });

      expect(result).toEqual({
        id: expect.any(String),
        name: 'Alice Example',
        email: 'alice@example.com',
        phone: null,
        role: 'user',
      });
      expect((result as unknown as Record<string, unknown>).passwordHash).toBeUndefined();
      expect((result as unknown as Record<string, unknown>).password_hash).toBeUndefined();

      const stored = await userModel.findByEmail('alice@example.com');
      expect(stored).not.toBeNull();
      expect(stored!.passwordHash).not.toBe('password123');
      expect(await bcrypt.compare('password123', stored!.passwordHash)).toBe(true);
    });

    it('throws ConflictError with EMAIL_ALREADY_EXISTS on duplicate email', async () => {
      const { service } = createService();
      await service.register({
        name: 'Alice',
        email: 'alice@example.com',
        password: 'password123',
      });

      await expect(
        service.register({
          name: 'Alice Two',
          email: 'ALICE@example.com',
          password: 'password123',
        }),
      ).rejects.toMatchObject({
        statusCode: 409,
        code: 'EMAIL_ALREADY_EXISTS',
      });

      await expect(
        service.register({
          name: 'Alice Two',
          email: 'alice@example.com',
          password: 'password123',
        }),
      ).rejects.toBeInstanceOf(ConflictError);
    });

    it('maps database 23505 unique violation race to ConflictError EMAIL_ALREADY_EXISTS', async () => {
      const { service, userModel } = createService();
      jest.spyOn(userModel, 'findByEmail').mockResolvedValueOnce(null);
      const pgError = Object.assign(new Error('duplicate key'), { code: '23505' });
      jest.spyOn(userModel, 'create').mockRejectedValueOnce(pgError);

      await expect(
        service.register({
          name: 'Race User',
          email: 'race@example.com',
          password: 'password123',
        }),
      ).rejects.toMatchObject({
        statusCode: 409,
        code: 'EMAIL_ALREADY_EXISTS',
      });
    });
  });

  describe('login', () => {
    it('returns a signed JWT with sub and role plus public user on valid credentials', async () => {
      const { service } = createService();
      const created = await service.register({
        name: 'Bob',
        email: 'bob@example.com',
        password: 'secret-password',
      });

      const result = await service.login({
        email: 'BOB@example.com',
        password: 'secret-password',
      });

      expect(result.user).toEqual(created);
      expect((result.user as unknown as Record<string, unknown>).passwordHash).toBeUndefined();

      const decoded = jwt.verify(result.token, jwtSecret) as jwt.JwtPayload;
      expect(decoded.sub).toBe(created.id);
      expect(decoded.role).toBe('user');
    });

    it('throws the same generic 401 INVALID_CREDENTIALS for unknown email and wrong password', async () => {
      const { service } = createService();
      await service.register({
        name: 'Bob',
        email: 'bob@example.com',
        password: 'secret-password',
      });

      await expect(
        service.login({ email: 'nobody@example.com', password: 'secret-password' }),
      ).rejects.toMatchObject({
        statusCode: 401,
        code: 'INVALID_CREDENTIALS',
      });

      await expect(
        service.login({ email: 'bob@example.com', password: 'wrong-password' }),
      ).rejects.toMatchObject({
        statusCode: 401,
        code: 'INVALID_CREDENTIALS',
      });

      await expect(
        service.login({ email: 'bob@example.com', password: 'wrong-password' }),
      ).rejects.toBeInstanceOf(UnauthorizedError);
    });
  });
});
