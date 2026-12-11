import { RequestHandler } from 'express';
import { Knex } from 'knex';
import { createDb } from './config/db';
import { env } from './config/env';
import { AuthController } from './controllers/auth.controller';
import { HealthController } from './controllers/health.controller';
import { createAuthenticate } from './middlewares/auth';
import { UserModel } from './models/user.model';
import { AuthService } from './services/auth.service';
import { Clock, SystemClock } from './utils/clock';

export interface AppContainer {
  db: Knex;
  clock: Clock;
  corsOrigin: string;
  authenticate: RequestHandler;
  healthController: HealthController;
  authController: AuthController;
}

/**
 * Composition root wiring database, models, services, middlewares, and controllers.
 */
export function createContainer(
  db: Knex = createDb(env.DATABASE_URL),
  clock: Clock = new SystemClock(),
): AppContainer {
  const userModel = new UserModel(db);

  const authService = new AuthService(userModel, {
    bcryptSaltRounds: env.BCRYPT_SALT_ROUNDS,
    jwtSecret: env.JWT_SECRET,
    jwtExpiresIn: env.JWT_EXPIRES_IN,
  });

  const authenticate = createAuthenticate(userModel, env.JWT_SECRET);

  const healthController = new HealthController(clock);
  const authController = new AuthController(authService);

  return {
    db,
    clock,
    corsOrigin: env.CORS_ORIGIN,
    authenticate,
    healthController,
    authController,
  };
}
