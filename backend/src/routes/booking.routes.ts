import { RequestHandler, Router } from 'express';
import { BookingController } from '../controllers/booking.controller';
import { validate } from '../middlewares/validate';
import { asyncHandler } from '../utils/asyncHandler';
import {
  bookingIdParamSchema,
  myBookingsQuerySchema,
  sendOtpSchema,
  verifyOtpSchema,
} from '../validators/booking.validator';

/**
 * Creates the `/api/bookings` router with authentication required on all routes.
 */
export function createBookingRouter(
  bookingController: BookingController,
  authenticate: RequestHandler,
): Router {
  const router = Router();

  router.use(authenticate);

  router.post(
    '/send-otp',
    validate(sendOtpSchema, 'body'),
    asyncHandler((req, res) => bookingController.sendOtp(req, res)),
  );

  router.post(
    '/verify-otp',
    validate(verifyOtpSchema, 'body'),
    asyncHandler((req, res) => bookingController.verifyOtp(req, res)),
  );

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
