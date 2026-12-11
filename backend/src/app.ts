import cors from 'cors';
import express, { Express, RequestHandler } from 'express';
import helmet from 'helmet';
import { AuthController } from './controllers/auth.controller';
import { BookingController } from './controllers/booking.controller';
import { EventController } from './controllers/event.controller';
import { HealthController } from './controllers/health.controller';
import { errorHandler } from './middlewares/errorHandler';
import { notFound } from './middlewares/notFound';
import { createApiRouter } from './routes';

export interface AppDependencies {
  corsOrigin: string;
  healthController: HealthController;
  authController?: AuthController;
  eventController?: EventController;
  bookingController?: BookingController;
  authenticate?: RequestHandler;
}

/**
 * Builds and configures the Express application without binding to a network port.
 */
export function createApp(deps: AppDependencies): Express {
  const app = express();

  app.use(helmet());
  app.use(cors({ origin: deps.corsOrigin }));
  app.use(express.json({ limit: '10kb' }));

  app.use(
    '/api',
    createApiRouter({
      healthController: deps.healthController,
      authController: deps.authController,
      eventController: deps.eventController,
      bookingController: deps.bookingController,
      authenticate: deps.authenticate,
    }),
  );

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
