import { BookingService } from '../../src/services/booking.service';
import { FakeBookingModel } from '../helpers/FakeBookingModel';
import { FakeClock } from '../helpers/FakeClock';
import { FakeEventModel } from '../helpers/FakeEventModel';
import { FakeIdempotencyModel } from '../helpers/FakeIdempotencyModel';
import { FakeTransactionManager } from '../helpers/FakeTransactionManager';

describe('BookingService Idempotency-Key', () => {
  const now = new Date('2026-12-12T10:00:00.000Z');
  const clock = new FakeClock(now);

  async function setup() {
    const eventModel = new FakeEventModel();
    const bookingModel = new FakeBookingModel(eventModel);
    const idempotencyModel = new FakeIdempotencyModel();
    const txManager = new FakeTransactionManager();
    const service = new BookingService(
      bookingModel,
      eventModel,
      txManager,
      clock,
      undefined,
      undefined,
      undefined,
      undefined,
      idempotencyModel,
    );

    const event = await eventModel.create({
      eventCode: 'IDEM-1',
      name: 'Idempotent Show',
      venue: 'Mumbai',
      category: 'concert',
      dateTime: new Date('2027-01-15T18:00:00.000Z'),
      ticketPriceCents: 50000,
      totalSeats: 10,
      now,
    });

    return { eventModel, bookingModel, idempotencyModel, service, event };
  }

  it('replays the original booking without changing seats when the same key and payload are reused', async () => {
    const { eventModel, service, event } = await setup();
    const key = 'idem-key-12345678';

    const first = await service.bookTicketsIdempotent('user-1', event.id, 2, undefined, key);
    expect(first.replayed).toBe(false);
    expect(first.booking.tickets).toBe(2);

    const second = await service.bookTicketsIdempotent('user-1', event.id, 2, undefined, key);
    expect(second.replayed).toBe(true);
    expect(second.booking.id).toBe(first.booking.id);

    const updatedEvent = await eventModel.findById(event.id);
    expect(updatedEvent?.seatsAvailable).toBe(8);
  });

  it('rejects with 422 IDEMPOTENCY_KEY_REUSED when the same key is used with a different payload', async () => {
    const { service, event } = await setup();
    const key = 'idem-key-reuse-diff';

    await service.bookTicketsIdempotent('user-1', event.id, 1, undefined, key);
    await expect(
      service.bookTicketsIdempotent('user-1', event.id, 3, undefined, key),
    ).rejects.toMatchObject({
      statusCode: 422,
      code: 'IDEMPOTENCY_KEY_REUSED',
    });
  });

  it('rejects malformed Idempotency-Key with 400 VALIDATION_ERROR', async () => {
    const { service, event } = await setup();

    for (const badKey of ['short', 'bad key spaces!', 'a'.repeat(129)]) {
      await expect(
        service.bookTicketsIdempotent('user-1', event.id, 1, undefined, badKey),
      ).rejects.toMatchObject({
        statusCode: 400,
        code: 'VALIDATION_ERROR',
      });
    }
  });

  it('behaves identically to normal booking when no Idempotency-Key is supplied', async () => {
    const { service, event } = await setup();
    const r1 = await service.bookTicketsIdempotent('user-1', event.id, 1);
    const r2 = await service.bookTicketsIdempotent('user-1', event.id, 1);
    expect(r1.replayed).toBe(false);
    expect(r2.replayed).toBe(false);
    expect(r1.booking.id).not.toBe(r2.booking.id);
  });
});
