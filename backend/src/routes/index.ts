import { RequestHandler, Router } from 'express';
import { AuthController } from '../controllers/auth.controller';
import { BookingController } from '../controllers/booking.controller';
import { EventController } from '../controllers/event.controller';
import { HealthController } from '../controllers/health.controller';
import { createAuthRouter } from './auth.routes';
import { createBookingRouter } from './booking.routes';
import { createEventRouter } from './event.routes';
import { createHealthRouter } from './health.routes';

export interface ApiRouterDependencies {
  healthController: HealthController;
  authController?: AuthController;
  eventController?: EventController;
  bookingController?: BookingController;
  authenticate?: RequestHandler;
}

/**
 * Aggregates all API route modules under `/api`.
 */
export function createApiRouter(deps: ApiRouterDependencies): Router {
  const router = Router();

  router.use('/health', createHealthRouter(deps.healthController));

  if (deps.authController) {
    router.use('/auth', createAuthRouter(deps.authController));
  }

  if (deps.eventController && deps.authenticate) {
    router.use(
      '/events',
      createEventRouter(deps.eventController, deps.authenticate, deps.bookingController),
    );
  }

  if (deps.bookingController && deps.authenticate) {
    router.use('/bookings', createBookingRouter(deps.bookingController, deps.authenticate));
  }

  return router;
}
