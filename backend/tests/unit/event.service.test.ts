import { ConflictError, NotFoundError, ValidationError } from '../../src/errors/AppError';
import { EventService } from '../../src/services/event.service';
import { FakeBookingModelForEvents } from '../helpers/FakeBookingModel';
import { FakeClock } from '../helpers/FakeClock';
import { FakeEventModel } from '../helpers/FakeEventModel';
import { FakeTransactionManager } from '../helpers/FakeTransactionManager';

describe('EventService', () => {
  const now = new Date('2026-06-01T12:00:00.000Z');
  const futureDate = '2026-07-01T18:00:00.000Z';
  const pastDate = '2026-05-01T18:00:00.000Z';

  function setup() {
    const clock = new FakeClock(now);
    const eventModel = new FakeEventModel();
    const bookingModel = new FakeBookingModelForEvents();
    const txManager = new FakeTransactionManager();
    const service = new EventService(eventModel, bookingModel, txManager, clock);
    return { clock, eventModel, bookingModel, service };
  }

  describe('createEvent', () => {
    it('creates an event with uppercased code, seatsAvailable = totalSeats, and ISO UTC dateTime', async () => {
      const { service } = setup();

      const event = await service.createEvent({
        eventCode: ' rock-2026 ',
        name: 'Rock Night',
        venue: 'Main Arena',
        category: 'concert',
        dateTime: '2026-07-01T23:30:00+05:30',
        ticketPrice: 49.99,
        totalSeats: 200,
      });

      expect(event).toEqual({
        id: expect.any(String),
        eventCode: 'ROCK-2026',
        name: 'Rock Night',
        venue: 'Main Arena',
        category: 'concert',
        dateTime: '2026-07-01T18:00:00.000Z',
        ticketPrice: 49.99,
        totalSeats: 200,
        seatsAvailable: 200,
        imageUrl: null,
        description: null,
      });
    });

    it('rejects past or present event dateTime using injected Clock', async () => {
      const { service } = setup();

      await expect(
        service.createEvent({
          eventCode: 'PAST-1',
          name: 'Past Show',
          venue: 'Arena',
          category: 'concert',
          dateTime: pastDate,
          ticketPrice: 10,
          totalSeats: 50,
        }),
      ).rejects.toBeInstanceOf(ValidationError);

      await expect(
        service.createEvent({
          eventCode: 'NOW-1',
          name: 'Now Show',
          venue: 'Arena',
          category: 'concert',
          dateTime: now.toISOString(),
          ticketPrice: 10,
          totalSeats: 50,
        }),
      ).rejects.toBeInstanceOf(ValidationError);
    });

    it('throws ConflictError EVENT_CODE_EXISTS on duplicate eventCode', async () => {
      const { service } = setup();
      await service.createEvent({
        eventCode: 'CONF-1',
        name: 'Conf',
        venue: 'Hall',
        category: 'conference',
        dateTime: futureDate,
        ticketPrice: 100,
        totalSeats: 100,
      });

      await expect(
        service.createEvent({
          eventCode: 'conf-1',
          name: 'Conf Duplicate',
          venue: 'Hall 2',
          category: 'conference',
          dateTime: futureDate,
          ticketPrice: 100,
          totalSeats: 100,
        }),
      ).rejects.toMatchObject({
        statusCode: 409,
        code: 'EVENT_CODE_EXISTS',
      });
    });
  });

  describe('listEvents & getEventById', () => {
    it('lists only upcoming non-deleted events sorted deterministically with pagination', async () => {
      const { service, clock } = setup();
      const e1 = await service.createEvent({
        eventCode: 'E1',
        name: 'Later',
        venue: 'V1',
        category: 'sports',
        dateTime: '2026-08-01T12:00:00Z',
        ticketPrice: 20,
        totalSeats: 10,
      });
      const e2 = await service.createEvent({
        eventCode: 'E2',
        name: 'Sooner',
        venue: 'V2',
        category: 'theatre',
        dateTime: '2026-06-15T12:00:00Z',
        ticketPrice: 30,
        totalSeats: 10,
      });

      clock.setNow(new Date('2026-07-01T00:00:00Z'));

      const page = await service.listEvents({ page: 1, limit: 10 });
      expect(page.data.map((e) => e.id)).toEqual([e1.id]);
      expect(page.pagination).toEqual({ page: 1, limit: 10, total: 1, totalPages: 1 });
      expect(e2.id).toBeDefined();
    });

    it('throws NotFoundError for soft-deleted events', async () => {
      const { service } = setup();
      const created = await service.createEvent({
        eventCode: 'DEL-1',
        name: 'To Delete',
        venue: 'Hall',
        category: 'concert',
        dateTime: futureDate,
        ticketPrice: 25,
        totalSeats: 10,
      });

      await service.deleteEvent(created.id);

      await expect(service.getEventById(created.id)).rejects.toBeInstanceOf(NotFoundError);
    });
  });

  describe('updateEvent', () => {
    it('rejects updating a past event with 409 EVENT_ALREADY_STARTED', async () => {
      const { service, clock } = setup();
      const created = await service.createEvent({
        eventCode: 'UPD-1',
        name: 'Show',
        venue: 'Hall',
        category: 'concert',
        dateTime: futureDate,
        ticketPrice: 25,
        totalSeats: 10,
      });

      clock.setNow(new Date('2026-07-02T00:00:00Z'));

      await expect(service.updateEvent(created.id, { name: 'New Name' })).rejects.toMatchObject({
        statusCode: 409,
        code: 'EVENT_ALREADY_STARTED',
      });
    });

    it('allows keeping own eventCode and rejects colliding with another event', async () => {
      const { service } = setup();
      const e1 = await service.createEvent({
        eventCode: 'CODE-A',
        name: 'A',
        venue: 'V',
        category: 'concert',
        dateTime: futureDate,
        ticketPrice: 10,
        totalSeats: 10,
      });
      await service.createEvent({
        eventCode: 'CODE-B',
        name: 'B',
        venue: 'V',
        category: 'concert',
        dateTime: futureDate,
        ticketPrice: 10,
        totalSeats: 10,
      });

      const updatedSame = await service.updateEvent(e1.id, { eventCode: 'code-a', name: 'A2' });
      expect(updatedSame.eventCode).toBe('CODE-A');

      await expect(service.updateEvent(e1.id, { eventCode: 'CODE-B' })).rejects.toBeInstanceOf(
        ConflictError,
      );
    });
  });

  describe('deleteEvent & addSeats', () => {
    it('soft-deletes event and cancels confirmed bookings in one transaction', async () => {
      const { service, bookingModel } = setup();
      const created = await service.createEvent({
        eventCode: 'DEL-TX',
        name: 'Show',
        venue: 'Hall',
        category: 'concert',
        dateTime: futureDate,
        ticketPrice: 25,
        totalSeats: 10,
      });

      await service.deleteEvent(created.id);

      expect(bookingModel.cancelledEventIds).toEqual([created.id]);
      await expect(service.deleteEvent(created.id)).rejects.toBeInstanceOf(NotFoundError);
    });

    it('adds seats to upcoming events and rejects past events', async () => {
      const { service, clock } = setup();
      const created = await service.createEvent({
        eventCode: 'SEATS-1',
        name: 'Show',
        venue: 'Hall',
        category: 'concert',
        dateTime: futureDate,
        ticketPrice: 25,
        totalSeats: 10,
      });

      const updated = await service.addSeats(created.id, 15);
      expect(updated.totalSeats).toBe(25);
      expect(updated.seatsAvailable).toBe(25);

      clock.setNow(new Date('2026-07-02T00:00:00Z'));
      await expect(service.addSeats(created.id, 5)).rejects.toMatchObject({
        statusCode: 409,
        code: 'EVENT_ALREADY_STARTED',
      });
    });
  });
});
