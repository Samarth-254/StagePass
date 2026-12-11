import { RequestHandler } from 'express';
import { Knex } from 'knex';
import { createDb } from './config/db';
import { env } from './config/env';
import { AdminController } from './controllers/admin.controller';
import { AuthController } from './controllers/auth.controller';
import { BookingController } from './controllers/booking.controller';
import { EventController } from './controllers/event.controller';
import { HealthController } from './controllers/health.controller';
import { UploadController } from './controllers/upload.controller';
import { createAuthenticate } from './middlewares/auth';
import { AdminModel } from './models/admin.model';
import { BookingModel } from './models/booking.model';
import { EventModel } from './models/event.model';
import { UserModel } from './models/user.model';
import { AdminService } from './services/admin.service';
import { AuthService } from './services/auth.service';
import { BookingService } from './services/booking.service';
import { EventService } from './services/event.service';
import { Clock, SystemClock } from './utils/clock';
import { KnexTransactionManager } from './utils/transaction';

export interface AppContainer {
  db: Knex;
  clock: Clock;
  corsOrigin: string;
  authenticate: RequestHandler;
  healthController: HealthController;
  authController: AuthController;
  eventController: EventController;
  bookingController: BookingController;
  uploadController: UploadController;
  adminController: AdminController;
}

/**
 * Composition root wiring database, models, services, middlewares, and controllers.
 */
export function createContainer(
  db: Knex = createDb(env.DATABASE_URL),
  clock: Clock = new SystemClock(),
): AppContainer {
  const txManager = new KnexTransactionManager(db);
  const userModel = new UserModel(db);
  const eventModel = new EventModel(db);
  const bookingModel = new BookingModel(db);
  const adminModel = new AdminModel(db);

  const authService = new AuthService(userModel, {
    bcryptSaltRounds: env.BCRYPT_SALT_ROUNDS,
    jwtSecret: env.JWT_SECRET,
    jwtExpiresIn: env.JWT_EXPIRES_IN,
  });

  const eventService = new EventService(eventModel, bookingModel, txManager, clock);
  const bookingService = new BookingService(bookingModel, eventModel, txManager, clock);
  const adminService = new AdminService(adminModel, clock);

  const authenticate = createAuthenticate(userModel, env.JWT_SECRET);

  const healthController = new HealthController(clock);
  const authController = new AuthController(authService);
  const eventController = new EventController(eventService);
  const bookingController = new BookingController(bookingService);
  const uploadController = new UploadController();
  const adminController = new AdminController(adminService);

  return {
    db,
    clock,
    corsOrigin: env.CORS_ORIGIN,
    authenticate,
    healthController,
    authController,
    eventController,
    bookingController,
    uploadController,
    adminController,
  };
}
