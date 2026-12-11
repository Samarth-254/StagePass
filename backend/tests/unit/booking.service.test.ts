import { ConflictError, NotFoundError } from '../../src/errors/AppError';
import { BookingService } from '../../src/services/booking.service';
import { FakeBookingModel } from '../helpers/FakeBookingModel';
import { FakeClock } from '../helpers/FakeClock';
import { FakeEventModel } from '../helpers/FakeEventModel';
import { FakeTransactionManager } from '../helpers/FakeTransactionManager';

describe('BookingService', () => {
  const now = new Date('2026-06-01T12:00:00.000Z');
  const futureDate = new Date('2026-07-01T18:00:00.000Z');

  async function setup() {
    const clock = new FakeClock(now);
    const eventModel = new FakeEventModel();
    const bookingModel = new FakeBookingModel(eventModel);
    const txManager = new FakeTransactionManager();
    const service = new BookingService(bookingModel, eventModel, txManager, clock);

    const event = await eventModel.create({
      eventCode: 'CON-1',
      name: 'Rock Night',
      venue: 'Arena',
      category: 'concert',
      dateTime: futureDate,
      ticketPriceCents: 1999,
      totalSeats: 10,
      now,
    });

    return { clock, eventModel, bookingModel, service, event };
  }

  describe('bookTickets', () => {
    it('atomically decrements seats, snapshots price in cents, and creates confirmed booking', async () => {
      const { service, event, eventModel } = await setup();

      const booking = await service.bookTickets('user-1', event.id, 3);

      expect(booking).toEqual({
        id: expect.any(String),
        eventId: event.id,
        userId: 'user-1',
        tickets: 3,
        totalPrice: 59.97,
        status: 'confirmed',
        bookedAt: now.toISOString(),
        event: {
          id: event.id,
          name: 'Rock Night',
          eventCode: 'CON-1',
          venue: 'Arena',
          dateTime: futureDate.toISOString(),
          imageUrl: null,
          description: null,
        },
      });

      const updatedEvent = await eventModel.findById(event.id);
      expect(updatedEvent!.seatsAvailable).toBe(7);
    });

    it('throws 409 INSUFFICIENT_SEATS with available seat count when seats are insufficient', async () => {
      const { service, event, eventModel } = await setup();

      await expect(service.bookTickets('user-1', event.id, 11)).rejects.toMatchObject({
        statusCode: 409,
        code: 'INSUFFICIENT_SEATS',
        message: expect.stringContaining('10'),
      });

      const unchanged = await eventModel.findById(event.id);
      expect(unchanged!.seatsAvailable).toBe(10);
    });

    it('throws 409 EVENT_ALREADY_STARTED when event start equals or precedes now', async () => {
      const { service, event, clock } = await setup();
      clock.setNow(futureDate);

      await expect(service.bookTickets('user-1', event.id, 1)).rejects.toMatchObject({
        statusCode: 409,
        code: 'EVENT_ALREADY_STARTED',
      });
    });

    it('throws 404 EVENT_NOT_FOUND for missing or soft-deleted event', async () => {
      const { service, event, eventModel } = await setup();
      await eventModel.softDelete(event.id, now);

      await expect(service.bookTickets('user-1', event.id, 1)).rejects.toBeInstanceOf(
        NotFoundError,
      );
    });
  });

  describe('getMyBookings & cancelBooking', () => {
    it('returns only caller bookings newest first with computed canCancel', async () => {
      const { service, event, clock } = await setup();
      const b1 = await service.bookTickets('user-1', event.id, 1);
      clock.advanceBy(1000);
      const b2 = await service.bookTickets('user-1', event.id, 2);
      await service.bookTickets('user-2', event.id, 1);

      const page = await service.getMyBookings('user-1', { page: 1, limit: 10 });
      expect(page.data.map((b) => b.id)).toEqual([b2.id, b1.id]);
      expect(page.data[0].canCancel).toBe(true);

      clock.setNow(futureDate);
      const afterStart = await service.getMyBookings('user-1', { page: 1, limit: 10 });
      expect(afterStart.data[0].canCancel).toBe(false);
    });

    it('cancels booking, returns seats, and rejects double-cancel, non-owner, or started event', async () => {
      const { service, event, eventModel, clock } = await setup();
      const booking = await service.bookTickets('user-1', event.id, 4);

      await expect(service.cancelBooking('user-2', booking.id)).rejects.toMatchObject({
        statusCode: 404,
        code: 'BOOKING_NOT_FOUND',
      });

      const cancelled = await service.cancelBooking('user-1', booking.id);
      expect(cancelled.status).toBe('cancelled');
      expect((await eventModel.findById(event.id))!.seatsAvailable).toBe(10);

      await expect(service.cancelBooking('user-1', booking.id)).rejects.toBeInstanceOf(
        ConflictError,
      );

      const b2 = await service.bookTickets('user-1', event.id, 2);
      clock.setNow(futureDate);
      await expect(service.cancelBooking('user-1', b2.id)).rejects.toMatchObject({
        statusCode: 409,
        code: 'EVENT_ALREADY_STARTED',
      });
    });
  });
});
