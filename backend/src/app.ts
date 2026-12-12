import cors from 'cors';
import express, { Express, RequestHandler } from 'express';
import helmet from 'helmet';
import path from 'path';
import { AdminController } from './controllers/admin.controller';
import { AuthController } from './controllers/auth.controller';
import { BookingController } from './controllers/booking.controller';
import { EventController } from './controllers/event.controller';
import { EventImportController } from './controllers/eventImport.controller';
import { HealthController } from './controllers/health.controller';
import { UploadController } from './controllers/upload.controller';
import { errorHandler } from './middlewares/errorHandler';
import { notFound } from './middlewares/notFound';
import { createApiRouter } from './routes';

export interface AppDependencies {
  corsOrigin: string;
  healthController: HealthController;
  authController?: AuthController;
  eventController?: EventController;
  eventImportController?: EventImportController;
  bookingController?: BookingController;
  uploadController?: UploadController;
  adminController?: AdminController;
  authenticate?: RequestHandler;
}

/**
 * Builds and configures the Express application without binding to a network port.
 */
export function createApp(deps: AppDependencies): Express {
  const app = express();

  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  app.use(
    cors({
      origin: deps.corsOrigin,
      allowedHeaders: ['Content-Type', 'Authorization', 'Idempotency-Key'],
    }),
  );
  const defaultJsonParser = express.json({ limit: '10kb' });
  const importConfirmJsonParser = express.json({ limit: '256kb' });
  app.use((req, res, next) => {
    if (req.path === '/api/events/import/confirm') {
      importConfirmJsonParser(req, res, next);
      return;
    }
    defaultJsonParser(req, res, next);
  });
  app.use('/uploads', express.static(path.resolve(process.cwd(), 'uploads')));

  app.use(
    '/api',
    createApiRouter({
      healthController: deps.healthController,
      authController: deps.authController,
      eventController: deps.eventController,
      eventImportController: deps.eventImportController,
      bookingController: deps.bookingController,
      uploadController: deps.uploadController,
      adminController: deps.adminController,
      authenticate: deps.authenticate,
    }),
  );

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
