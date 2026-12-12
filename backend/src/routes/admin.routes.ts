import { RequestHandler, Router } from 'express';
import { AdminController } from '../controllers/admin.controller';
import { authorize } from '../middlewares/auth';
import { validate } from '../middlewares/validate';
import { asyncHandler } from '../utils/asyncHandler';
import {
  adminBookingsQuerySchema,
  adminExportQuerySchema,
  checkInBookingSchema,
} from '../validators/admin.validator';

/**
 * Creates the `/api/admin` router restricted to admin users.
 */
export function createAdminRouter(
  adminController: AdminController,
  authenticate: RequestHandler,
): Router {
  const router = Router();

  router.use(authenticate, authorize('admin'));

  router.get(
    '/analytics',
    asyncHandler((req, res) => adminController.getAnalytics(req, res)),
  );

  router.get(
    '/bookings',
    validate(adminBookingsQuerySchema, 'query'),
    asyncHandler((req, res) => adminController.listBookings(req, res)),
  );

  router.get(
    '/bookings/export',
    validate(adminExportQuerySchema, 'query'),
    asyncHandler((req, res) => adminController.exportCsv(req, res)),
  );

  router.post(
    '/bookings/check-in',
    validate(checkInBookingSchema, 'body'),
    asyncHandler((req, res) => adminController.checkIn(req, res)),
  );

  return router;
}
