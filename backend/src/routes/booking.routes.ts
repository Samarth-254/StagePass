import { RequestHandler, Router } from 'express';
import { BookingController } from '../controllers/booking.controller';
import { validate } from '../middlewares/validate';
import { asyncHandler } from '../utils/asyncHandler';
import { bookingIdParamSchema, myBookingsQuerySchema } from '../validators/booking.validator';

/**
 * Creates the `/api/bookings` router with authentication required on all routes.
 */
export function createBookingRouter(
  bookingController: BookingController,
  authenticate: RequestHandler,
): Router {
  const router = Router();

  router.use(authenticate);

  router.get(
    '/me',
    validate(myBookingsQuerySchema, 'query'),
    asyncHandler((req, res) => bookingController.getMyBookings(req, res)),
  );

  router.post(
    '/:id/cancel',
    validate(bookingIdParamSchema, 'params'),
    asyncHandler((req, res) => bookingController.cancel(req, res)),
  );

  return router;
}
