import { RequestHandler, Router } from 'express';
import { BookingController } from '../controllers/booking.controller';
import { EventController } from '../controllers/event.controller';
import { authorize } from '../middlewares/auth';
import { validate } from '../middlewares/validate';
import { asyncHandler } from '../utils/asyncHandler';
import { bookTicketsSchema } from '../validators/booking.validator';
import {
  addSeatsSchema,
  createEventSchema,
  eventIdParamSchema,
  listEventsQuerySchema,
  searchEventsQuerySchema,
  updateEventSchema,
} from '../validators/event.validator';

/**
 * Creates the `/api/events` router with authentication and admin role guards.
 */
export function createEventRouter(
  eventController: EventController,
  authenticate: RequestHandler,
  bookingController?: BookingController,
): Router {
  const router = Router();

  router.use(authenticate);

  router.get(
    '/',
    validate(listEventsQuerySchema, 'query'),
    asyncHandler((req, res) => eventController.list(req, res)),
  );

  // Registered before /:id so "search" is never parsed as an event UUID.
  router.get(
    '/search',
    validate(searchEventsQuerySchema, 'query'),
    asyncHandler((req, res) => eventController.search(req, res)),
  );

  router.get(
    '/:id',
    validate(eventIdParamSchema, 'params'),
    asyncHandler((req, res) => eventController.getById(req, res)),
  );

  router.post(
    '/',
    authorize('admin'),
    validate(createEventSchema, 'body'),
    asyncHandler((req, res) => eventController.create(req, res)),
  );

  router.put(
    '/:id',
    authorize('admin'),
    validate(eventIdParamSchema, 'params'),
    validate(updateEventSchema, 'body'),
    asyncHandler((req, res) => eventController.update(req, res)),
  );

  router.delete(
    '/:id',
    authorize('admin'),
    validate(eventIdParamSchema, 'params'),
    asyncHandler((req, res) => eventController.remove(req, res)),
  );

  router.post(
    '/:id/add-seats',
    authorize('admin'),
    validate(eventIdParamSchema, 'params'),
    validate(addSeatsSchema, 'body'),
    asyncHandler((req, res) => eventController.addSeats(req, res)),
  );

  if (bookingController) {
    router.post(
      '/:id/book',
      validate(eventIdParamSchema, 'params'),
      validate(bookTicketsSchema, 'body'),
      asyncHandler((req, res) => bookingController.book(req, res)),
    );
  }

  return router;
}
