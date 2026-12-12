import { BookingService } from '../../src/services/booking.service';
import { EventService } from '../../src/services/event.service';
import { decodeCursor } from '../../src/utils/cursor';
import { FakeBookingModel } from '../helpers/FakeBookingModel';
import { FakeClock } from '../helpers/FakeClock';
import { FakeEventModel } from '../helpers/FakeEventModel';
import { FakeTransactionManager } from '../helpers/FakeTransactionManager';

describe('Cursor pagination in EventService and BookingService', () => {
  const now = new Date('2026-12-12T10:00:00.000Z');
  const clock = new FakeClock(now);

  function setup() {
    const eventModel = new FakeEventModel();
    const bookingModel = new FakeBookingModel(eventModel);
    const txManager = new FakeTransactionManager();
    const eventService = new EventService(eventModel, bookingModel, txManager, clock);
    const bookingService = new BookingService(bookingModel, eventModel, txManager, clock);
    return { eventModel, bookingModel, eventService, bookingService };
  }

  it('paginates events with cursor and handles exact-multiple-of-limit (hasMore false, nextCursor null)', async () => {
    const { eventService } = setup();

    for (let i = 1; i <= 4; i++) {
      await eventService.createEvent({
        eventCode: `CUR-${i}`,
        name: `Event ${i}`,
        venue: 'Mumbai',
        category: 'concert',
        dateTime: `2027-01-0${i}T12:00:00.000Z`,
        ticketPrice: 500,
        totalSeats: 100,
      });
    }

    const p1 = await eventService.listEvents({ limit: 2 });
    expect(p1.data).toHaveLength(2);
    expect(p1.hasMore).toBe(true);
    expect(p1.nextCursor).toEqual(expect.any(String));
    expect(p1.pagination).toEqual({ page: 1, limit: 2, total: 4, totalPages: 2 });

    const p2 = await eventService.listEvents({ limit: 2, cursor: p1.nextCursor! });
    expect(p2.data).toHaveLength(2);
    expect(p2.data.map((e) => e.eventCode)).toEqual(['CUR-3', 'CUR-4']);
    expect(p2.hasMore).toBe(false);
    expect(p2.nextCursor).toBeNull();
    expect(p2.pagination).toEqual({ page: null, limit: 2, total: 4, totalPages: null });
  });

  it('returns empty list with hasMore false and nextCursor null when no events exist', async () => {
    const { eventService } = setup();
    const res = await eventService.listEvents({ limit: 20, cursor: undefined });
    expect(res.data).toEqual([]);
    expect(res.hasMore).toBe(false);
    expect(res.nextCursor).toBeNull();
    expect(res.pagination.total).toBe(0);
  });

  it('supports cursor pagination on searchEvents and decodes cursor cleanly', async () => {
    const { eventService } = setup();
    for (let i = 1; i <= 3; i++) {
      await eventService.createEvent({
        eventCode: `SRCH-${i}`,
        name: `Jazz Night ${i}`,
        venue: 'Delhi',
        category: 'concert',
        dateTime: `2027-02-0${i}T18:00:00.000Z`,
        ticketPrice: 400,
        totalSeats: 50,
      });
    }

    const first = await eventService.searchEvents({ name: 'Jazz', limit: 2 });
    expect(first.data).toHaveLength(2);
    expect(first.hasMore).toBe(true);
    const decoded = decodeCursor(first.nextCursor!);
    expect(decoded.id).toBe(first.data[1].id);

    const second = await eventService.searchEvents({
      name: 'Jazz',
      limit: 2,
      cursor: first.nextCursor!,
    });
    expect(second.data).toHaveLength(1);
    expect(second.hasMore).toBe(false);
    expect(second.nextCursor).toBeNull();
  });

  it('paginates user bookings newest-first with cursor', async () => {
    const { eventService, bookingService } = setup();
    const ev = await eventService.createEvent({
      eventCode: 'BK-CUR-1',
      name: 'Show',
      venue: 'Pune',
      category: 'theatre',
      dateTime: '2027-03-01T15:00:00.000Z',
      ticketPrice: 300,
      totalSeats: 50,
    });

    clock.setNow(new Date('2026-12-12T10:01:00.000Z'));
    await bookingService.bookTickets('user-1', ev.id, 1);
    clock.setNow(new Date('2026-12-12T10:02:00.000Z'));
    await bookingService.bookTickets('user-1', ev.id, 1);
    clock.setNow(new Date('2026-12-12T10:03:00.000Z'));
    await bookingService.bookTickets('user-1', ev.id, 1);

    const b1 = await bookingService.getMyBookings('user-1', { limit: 2 });
    expect(b1.data).toHaveLength(2);
    expect(b1.hasMore).toBe(true);
    expect(b1.nextCursor).toEqual(expect.any(String));

    const b2 = await bookingService.getMyBookings('user-1', { limit: 2, cursor: b1.nextCursor! });
    expect(b2.data).toHaveLength(1);
    expect(b2.hasMore).toBe(false);
    expect(b2.nextCursor).toBeNull();
  });
});
