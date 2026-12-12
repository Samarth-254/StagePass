import { randomUUID } from 'crypto';
import {
  BookingRecord,
  BookingRepository,
  BookingWithEventAndSortKey,
  BookingWithEventRecord,
  CreateBookingModelInput,
} from '../../src/models/booking.model';
import { DecodedCursor } from '../../src/utils/cursor';
import { TransactionContext } from '../../src/utils/transaction';
import { FakeEventModel } from './FakeEventModel';

export class FakeBookingModelForEvents {
  public cancelledEventIds: string[] = [];

  async cancelConfirmedByEventId(
    eventId: string,
    _now: Date,
    _trx?: TransactionContext,
  ): Promise<number> {
    this.cancelledEventIds.push(eventId);
    return 1;
  }
}

/**
 * In-memory fake implementation of BookingRepository for isolated BookingService unit tests.
 */
export class FakeBookingModel implements BookingRepository {
  public bookings: BookingRecord[] = [];

  constructor(private readonly eventModel: FakeEventModel) {}

  async create(data: CreateBookingModelInput, _trx?: TransactionContext): Promise<BookingRecord> {
    const record: BookingRecord = {
      id: randomUUID(),
      userId: data.userId,
      eventId: data.eventId,
      tickets: data.tickets,
      totalPriceCents: data.totalPriceCents,
      status: 'confirmed',
      bookedAt: new Date(data.now),
      cancelledAt: null,
      attendeeName: data.attendeeName ?? null,
      attendeeEmail: data.attendeeEmail ?? null,
      attendeePhone: data.attendeePhone ?? null,
    };
    this.bookings.push(record);
    return record;
  }

  async findByUserId(
    userId: string,
    page: number,
    limit: number,
  ): Promise<{ items: BookingWithEventRecord[]; total: number }> {
    const matching = this.bookings
      .filter((b) => b.userId === userId)
      .sort((a, b) => b.bookedAt.getTime() - a.bookedAt.getTime() || b.id.localeCompare(a.id));

    const offset = (page - 1) * limit;
    const slice = matching.slice(offset, offset + limit);

    const items: BookingWithEventRecord[] = slice.map((b) => {
      const event = this.eventModel.events.find((e) => e.id === b.eventId)!;
      return {
        ...b,
        event: {
          id: event.id,
          name: event.name,
          eventCode: event.eventCode,
          venue: event.venue,
          dateTime: event.dateTime,
          imageUrl: event.imageUrl,
          description: event.description,
        },
      };
    });

    return { items, total: matching.length };
  }

  async findByUserIdByCursor(
    userId: string,
    limit: number,
    cursor?: DecodedCursor,
  ): Promise<{ items: BookingWithEventAndSortKey[]; total: number; hasMore: boolean }> {
    const matching = this.bookings
      .filter((b) => b.userId === userId)
      .sort((a, b) => b.bookedAt.getTime() - a.bookedAt.getTime() || b.id.localeCompare(a.id));

    const afterCursor = cursor
      ? matching.filter((b) => {
          const cursorMs = new Date(cursor.sortKey).getTime();
          const bMs = b.bookedAt.getTime();
          return bMs < cursorMs || (bMs === cursorMs && b.id < cursor.id);
        })
      : matching;

    const hasMore = afterCursor.length > limit;
    const slice = afterCursor.slice(0, limit);

    const items: BookingWithEventAndSortKey[] = slice.map((b) => {
      const event = this.eventModel.events.find((e) => e.id === b.eventId)!;
      return {
        ...b,
        sortKey: b.bookedAt.toISOString(),
        event: {
          id: event.id,
          name: event.name,
          eventCode: event.eventCode,
          venue: event.venue,
          dateTime: event.dateTime,
          imageUrl: event.imageUrl,
          description: event.description,
        },
      };
    });

    return { items, total: matching.length, hasMore };
  }

  async findByIdWithEvent(
    id: string,
    _trx?: TransactionContext,
  ): Promise<BookingWithEventRecord | null> {
    const b = this.bookings.find((item) => item.id === id);
    if (!b) return null;
    const event = this.eventModel.events.find((e) => e.id === b.eventId)!;
    return {
      ...b,
      event: {
        id: event.id,
        name: event.name,
        eventCode: event.eventCode,
        venue: event.venue,
        dateTime: event.dateTime,
        imageUrl: event.imageUrl,
        description: event.description,
      },
    };
  }

  async findByIdForUserForUpdate(
    id: string,
    userId: string,
    _trx?: TransactionContext,
  ): Promise<BookingRecord | null> {
    return this.bookings.find((b) => b.id === id && b.userId === userId) ?? null;
  }

  async markCancelledIfConfirmed(
    id: string,
    now: Date,
    _trx?: TransactionContext,
  ): Promise<BookingRecord | null> {
    const booking = this.bookings.find((b) => b.id === id && b.status === 'confirmed');
    if (!booking) return null;
    booking.status = 'cancelled';
    booking.cancelledAt = new Date(now);
    return booking;
  }

  async cancelConfirmedByEventId(
    eventId: string,
    now: Date,
    _trx?: TransactionContext,
  ): Promise<number> {
    let count = 0;
    for (const b of this.bookings) {
      if (b.eventId === eventId && b.status === 'confirmed') {
        b.status = 'cancelled';
        b.cancelledAt = new Date(now);
        count++;
      }
    }
    return count;
  }
}
