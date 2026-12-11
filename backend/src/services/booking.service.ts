import { ConflictError, NotFoundError } from '../errors/AppError';
import { BookingRepository, BookingStatus } from '../models/booking.model';
import { EventRepository, PaginatedResult } from '../models/event.model';
import { Clock } from '../utils/clock';
import { centsToNumber, multiplyCents } from '../utils/money';
import { TransactionManager } from '../utils/transaction';

export interface PublicBookingEventSummary {
  id: string;
  name: string;
  eventCode: string;
  venue: string;
  dateTime: string;
  imageUrl?: string | null;
  description?: string | null;
}

export interface PublicBooking {
  id: string;
  eventId: string;
  userId: string;
  tickets: number;
  totalPrice: number;
  status: BookingStatus;
  bookedAt: string;
  cancelledAt?: string | null;
  canCancel?: boolean;
  event?: PublicBookingEventSummary;
}

/**
 * Handles atomic ticket booking, user booking history, and transactional cancellations.
 */
export class BookingService {
  constructor(
    private readonly bookingModel: BookingRepository,
    private readonly eventModel: EventRepository,
    private readonly txManager: TransactionManager,
    private readonly clock: Clock,
  ) {}

  async bookTickets(
    userId: string,
    eventId: string,
    tickets: number,
    attendee?: { name?: string; email?: string; phone?: string },
  ): Promise<PublicBooking> {
    const now = this.clock.now();

    return this.txManager.run(async (trx) => {
      const updatedEvent = await this.eventModel.decrementSeatsIfAvailable(
        eventId,
        tickets,
        now,
        trx,
      );

      if (!updatedEvent) {
        const event = await this.eventModel.findById(eventId, trx);
        if (!event) {
          throw new NotFoundError('Event not found', undefined, 'EVENT_NOT_FOUND');
        }
        if (event.dateTime.getTime() <= now.getTime()) {
          throw new ConflictError(
            'Cannot book tickets for an event that has already started',
            undefined,
            'EVENT_ALREADY_STARTED',
          );
        }
        throw new ConflictError(
          `Only ${event.seatsAvailable} seats available`,
          undefined,
          'INSUFFICIENT_SEATS',
        );
      }

      const totalPriceCents = multiplyCents(updatedEvent.ticketPriceCents, tickets);
      const booking = await this.bookingModel.create(
        {
          userId,
          eventId,
          tickets,
          totalPriceCents,
          attendeeName: attendee?.name ?? null,
          attendeeEmail: attendee?.email ?? null,
          attendeePhone: attendee?.phone ?? null,
          now,
        },
        trx,
      );

      return {
        id: booking.id,
        eventId: booking.eventId,
        userId: booking.userId,
        tickets: booking.tickets,
        totalPrice: centsToNumber(booking.totalPriceCents),
        status: booking.status,
        bookedAt: booking.bookedAt.toISOString(),
        event: {
          id: updatedEvent.id,
          name: updatedEvent.name,
          eventCode: updatedEvent.eventCode,
          venue: updatedEvent.venue,
          dateTime: updatedEvent.dateTime.toISOString(),
          imageUrl: updatedEvent.imageUrl,
          description: updatedEvent.description,
        },
      };
    });
  }

  async getMyBookings(
    userId: string,
    params: { page: number; limit: number },
  ): Promise<PaginatedResult<PublicBooking>> {
    const now = this.clock.now();
    const { items, total } = await this.bookingModel.findByUserId(
      userId,
      params.page,
      params.limit,
    );

    return {
      data: items.map((item) => ({
        id: item.id,
        eventId: item.eventId,
        userId: item.userId,
        tickets: item.tickets,
        totalPrice: centsToNumber(item.totalPriceCents),
        status: item.status,
        bookedAt: item.bookedAt.toISOString(),
        cancelledAt: item.cancelledAt ? item.cancelledAt.toISOString() : null,
        canCancel:
          item.status === 'confirmed' && item.event.dateTime.getTime() > now.getTime(),
        event: {
          id: item.event.id,
          name: item.event.name,
          eventCode: item.event.eventCode,
          venue: item.event.venue,
          dateTime: item.event.dateTime.toISOString(),
          imageUrl: item.event.imageUrl,
          description: item.event.description,
        },
      })),
      pagination: {
        page: params.page,
        limit: params.limit,
        total,
        totalPages: total === 0 ? 0 : Math.ceil(total / params.limit),
      },
    };
  }

  async cancelBooking(userId: string, bookingId: string): Promise<PublicBooking> {
    const now = this.clock.now();

    return this.txManager.run(async (trx) => {
      // Lock booking first, then event, to prevent deadlocks across concurrent operations.
      const booking = await this.bookingModel.findByIdForUserForUpdate(bookingId, userId, trx);
      if (!booking) {
        throw new NotFoundError('Booking not found', undefined, 'BOOKING_NOT_FOUND');
      }

      if (booking.status === 'cancelled') {
        throw new ConflictError(
          'Booking is already cancelled',
          undefined,
          'ALREADY_CANCELLED',
        );
      }

      const event = await this.eventModel.findByIdForUpdate(booking.eventId, trx);
      if (!event || event.dateTime.getTime() <= now.getTime()) {
        throw new ConflictError(
          'Cannot cancel a booking after the event has started',
          undefined,
          'EVENT_ALREADY_STARTED',
        );
      }

      const cancelled = await this.bookingModel.markCancelledIfConfirmed(booking.id, now, trx);
      if (!cancelled) {
        throw new ConflictError(
          'Booking is already cancelled',
          undefined,
          'ALREADY_CANCELLED',
        );
      }

      await this.eventModel.incrementSeatsAvailable(booking.eventId, booking.tickets, now, trx);

      return {
        id: cancelled.id,
        eventId: cancelled.eventId,
        userId: cancelled.userId,
        tickets: cancelled.tickets,
        totalPrice: centsToNumber(cancelled.totalPriceCents),
        status: cancelled.status,
        bookedAt: cancelled.bookedAt.toISOString(),
        cancelledAt: cancelled.cancelledAt ? cancelled.cancelledAt.toISOString() : null,
      };
    });
  }
}
