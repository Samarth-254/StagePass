import { RequestHandler, Router } from 'express';
import { AdminController } from '../controllers/admin.controller';
import { AuthController } from '../controllers/auth.controller';
import { BookingController } from '../controllers/booking.controller';
import { EventController } from '../controllers/event.controller';
import { EventImportController } from '../controllers/eventImport.controller';
import { HealthController } from '../controllers/health.controller';
import { UploadController } from '../controllers/upload.controller';
import { createAdminRouter } from './admin.routes';
import { createAuthRouter } from './auth.routes';
import { createBookingRouter } from './booking.routes';
import { createEventRouter } from './event.routes';
import { createHealthRouter } from './health.routes';
import { createUploadRouter } from './upload.routes';

export interface ApiRouterDependencies {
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
 * Aggregates all API route modules under `/api`.
 */
export function createApiRouter(deps: ApiRouterDependencies): Router {
  const router = Router();

  router.use('/health', createHealthRouter(deps.healthController));

  if (deps.authController) {
    router.use('/auth', createAuthRouter(deps.authController, deps.authenticate));
  }

  if (deps.eventController && deps.authenticate) {
    router.use(
      '/events',
      createEventRouter(
        deps.eventController,
        deps.authenticate,
        deps.bookingController,
        deps.eventImportController,
      ),
    );
  }

  if (deps.bookingController && deps.authenticate) {
    router.use('/bookings', createBookingRouter(deps.bookingController, deps.authenticate));
  }

  if (deps.uploadController && deps.authenticate) {
    router.use('/uploads', createUploadRouter(deps.uploadController, deps.authenticate));
  }

  if (deps.adminController && deps.authenticate) {
    router.use('/admin', createAdminRouter(deps.adminController, deps.authenticate));
  }

  return router;
}
