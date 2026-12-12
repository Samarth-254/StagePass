import { RequestHandler } from 'express';
import { Knex } from 'knex';
import { createDb } from './config/db';
import { env } from './config/env';
import { AdminController } from './controllers/admin.controller';
import { AuthController } from './controllers/auth.controller';
import { BookingController } from './controllers/booking.controller';
import { EventController } from './controllers/event.controller';
import { EventImportController } from './controllers/eventImport.controller';
import { HealthController } from './controllers/health.controller';
import { UploadController } from './controllers/upload.controller';
import { createAuthenticate } from './middlewares/auth';
import { AdminModel } from './models/admin.model';
import { BookingModel } from './models/booking.model';
import { EventModel } from './models/event.model';
import { IdempotencyModel } from './models/idempotency.model';
import { UserModel } from './models/user.model';
import { AdminService } from './services/admin.service';
import { AuthService } from './services/auth.service';
import { BookingService } from './services/booking.service';
import { BrevoEmailService, EmailService, NoopEmailService } from './services/email.service';
import { EventService } from './services/event.service';
import { EventImportService } from './services/eventImport.service';
import {
  DocumentExtractor,
  UnconfiguredDocumentExtractor,
} from './services/extraction/documentExtractor';
import {
  DEFAULT_GEMINI_MODEL,
  GeminiDocumentExtractor,
} from './services/extraction/geminiDocumentExtractor';
import { OtpService } from './services/otp.service';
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
  eventImportController: EventImportController;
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
  extractorOverride?: DocumentExtractor,
): AppContainer {
  const txManager = new KnexTransactionManager(db);
  const userModel = new UserModel(db);
  const eventModel = new EventModel(db);
  const bookingModel = new BookingModel(db);
  const idempotencyModel = new IdempotencyModel(db);
  const adminModel = new AdminModel(db);

  const emailService: EmailService =
    env.NODE_ENV !== 'test' && env.BREVO_API_KEY && env.BREVO_SENDER_EMAIL
      ? new BrevoEmailService({
          apiKey: env.BREVO_API_KEY,
          senderEmail: env.BREVO_SENDER_EMAIL,
          senderName: env.BREVO_SENDER_NAME ?? 'StagePass',
          replyTo: env.BREVO_REPLY_TO,
        })
      : new NoopEmailService();

  const otpService = new OtpService(emailService, clock, env.JWT_SECRET);

  const authService = new AuthService(userModel, {
    bcryptSaltRounds: env.BCRYPT_SALT_ROUNDS,
    jwtSecret: env.JWT_SECRET,
    jwtExpiresIn: env.JWT_EXPIRES_IN,
  });

  const eventService = new EventService(eventModel, bookingModel, txManager, clock);
  const documentExtractor: DocumentExtractor =
    extractorOverride ??
    (env.GEMINI_API_KEY
      ? new GeminiDocumentExtractor({
          apiKey: env.GEMINI_API_KEY,
          model: env.GEMINI_MODEL ?? DEFAULT_GEMINI_MODEL,
          timeoutMs: env.GEMINI_TIMEOUT_MS ?? 60000,
        })
      : new UnconfiguredDocumentExtractor());
  const eventImportService = new EventImportService(
    documentExtractor,
    eventService,
    clock,
    env.IMPORT_DEFAULT_TIMEZONE ?? 'Asia/Kolkata',
  );
  const bookingService = new BookingService(
    bookingModel,
    eventModel,
    txManager,
    clock,
    emailService,
    otpService,
    env.ADMIN_EMAIL,
    userModel,
    idempotencyModel,
  );
  const adminService = new AdminService(adminModel, clock);

  const authenticate = createAuthenticate(userModel, env.JWT_SECRET);

  const healthController = new HealthController(clock);
  const authController = new AuthController(authService);
  const eventController = new EventController(eventService);
  const eventImportController = new EventImportController(eventImportService);
  const bookingController = new BookingController(bookingService, otpService);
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
    eventImportController,
    bookingController,
    uploadController,
    adminController,
  };
}
