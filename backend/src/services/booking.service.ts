import crypto from 'node:crypto';
import { AppError, ConflictError, NotFoundError, ValidationError } from '../errors/AppError';
import { BookingRepository, BookingStatus } from '../models/booking.model';
import { EventRepository, PaginatedResult } from '../models/event.model';
import { IdempotencyRepository } from '../models/idempotency.model';
import { Clock } from '../utils/clock';
import { decodeCursor, encodeCursor } from '../utils/cursor';
import { centsToNumber, multiplyCents } from '../utils/money';
import { TransactionContext, TransactionManager } from '../utils/transaction';
import { EmailService } from './email.service';
import { OtpService } from './otp.service';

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

export interface UserProfilePhoneUpdater {
  updateProfile(id: string, data: { phone: string }): Promise<unknown>;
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
    private readonly emailService?: EmailService,
    private readonly otpService?: OtpService,
    private readonly adminNotificationEmail?: string,
    private readonly userProfileUpdater?: UserProfilePhoneUpdater,
    private readonly idempotencyModel?: IdempotencyRepository,
  ) {}

  private async executeBookingTx(
    trx: TransactionContext,
    userId: string,
    eventId: string,
    tickets: number,
    attendee: { name?: string; email?: string; phone?: string } | undefined,
    now: Date,
  ): Promise<PublicBooking> {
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
  }

  async bookTickets(
    userId: string,
    eventId: string,
    tickets: number,
    attendee?: { name?: string; email?: string; phone?: string; verificationToken?: string },
  ): Promise<PublicBooking> {
    const { booking } = await this.bookTicketsIdempotent(userId, eventId, tickets, attendee);
    return booking;
  }

  async bookTicketsIdempotent(
    userId: string,
    eventId: string,
    tickets: number,
    attendee?: { name?: string; email?: string; phone?: string; verificationToken?: string },
    idempotencyKey?: string,
  ): Promise<{ booking: PublicBooking; replayed: boolean }> {
    if (idempotencyKey !== undefined) {
      if (!/^[A-Za-z0-9_.:-]{8,128}$/.test(idempotencyKey)) {
        throw new ValidationError(
          'Idempotency-Key must be 8 to 128 characters of [A-Za-z0-9_.:-]',
        );
      }
    }

    if (attendee?.verificationToken && attendee.email && this.otpService) {
      this.otpService.assertValidVerificationToken(
        attendee.verificationToken,
        userId,
        eventId,
        attendee.email,
      );
    }

    const now = this.clock.now();
    const requestHash =
      idempotencyKey !== undefined
        ? crypto.createHash('sha256').update(`${eventId}:${tickets}`).digest('hex')
        : null;

    const outcome = await this.txManager.run(async (trx) => {
      if (idempotencyKey !== undefined && this.idempotencyModel && requestHash) {
        const { inserted, record } = await this.idempotencyModel.insertOrGetExisting(
          userId,
          idempotencyKey,
          requestHash,
          trx,
        );

        if (!inserted) {
          if (record.requestHash !== requestHash) {
            throw new AppError(
              422,
              'IDEMPOTENCY_KEY_REUSED',
              'Idempotency-Key was already used with a different booking payload.',
            );
          }

          if (!record.bookingId) {
            throw new AppError(
              409,
              'IDEMPOTENCY_IN_FLIGHT',
              'A booking with this Idempotency-Key is still processing.',
            );
          }

          const existing = await this.bookingModel.findByIdWithEvent(record.bookingId, trx);
          if (!existing) {
            throw new NotFoundError('Booking not found', undefined, 'BOOKING_NOT_FOUND');
          }

          return {
            replayed: true,
            booking: {
              id: existing.id,
              eventId: existing.eventId,
              userId: existing.userId,
              tickets: existing.tickets,
              totalPrice: centsToNumber(existing.totalPriceCents),
              status: existing.status,
              bookedAt: existing.bookedAt.toISOString(),
              cancelledAt: existing.cancelledAt ? existing.cancelledAt.toISOString() : null,
              event: {
                id: existing.event.id,
                name: existing.event.name,
                eventCode: existing.event.eventCode,
                venue: existing.event.venue,
                dateTime: existing.event.dateTime.toISOString(),
                imageUrl: existing.event.imageUrl,
                description: existing.event.description,
              },
            } as PublicBooking,
          };
        }

        const createdBooking = await this.executeBookingTx(
          trx,
          userId,
          eventId,
          tickets,
          attendee,
          now,
        );
        await this.idempotencyModel.attachBookingId(record.id, createdBooking.id, trx);
        return { replayed: false, booking: createdBooking };
      }

      const createdBooking = await this.executeBookingTx(
        trx,
        userId,
        eventId,
        tickets,
        attendee,
        now,
      );
      return { replayed: false, booking: createdBooking };
    });

    if (!outcome.replayed) {
      if (attendee?.phone && this.userProfileUpdater) {
        this.userProfileUpdater
          .updateProfile(userId, { phone: attendee.phone })
          .catch((err) => console.error('Failed to persist user phone:', err));
      }

      if (this.emailService) {
        this.dispatchBookingEmails(outcome.booking, attendee);
      }
    }

    return outcome;
  }

  private dispatchBookingEmails(
    booking: PublicBooking,
    attendee?: { name?: string; email?: string; phone?: string },
  ): void {
    const passCode = booking.id.slice(0, 8).toUpperCase();
    const eventName = booking.event?.name ?? 'Event';
    const eventVenue = booking.event?.venue ?? '';
    const eventDateIst = booking.event?.dateTime
      ? `${new Intl.DateTimeFormat('en-IN', {
          timeZone: 'Asia/Kolkata',
          dateStyle: 'medium',
          timeStyle: 'short',
        }).format(new Date(booking.event.dateTime))} IST`
      : '';
    const totalFormatted = `INR ${booking.totalPrice.toFixed(2)}`;

    if (attendee?.email) {
      this.emailService
        ?.sendEmail({
          to: attendee.email,
          toName: attendee.name,
          subject: `Booking Confirmed: ${eventName} (#${passCode})`,
          htmlContent: `
            <div style="font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px;">
              <h2 style="margin: 0 0 8px; color: #0f172a;">Thank you for your booking!</h2>
              <p style="margin: 0 0 16px; color: #475569; font-size: 14px;">
                Your tickets for <strong>${eventName}</strong> are confirmed.
              </p>
              <div style="background: #f8fafc; border-radius: 10px; padding: 16px; font-size: 14px; color: #1e293b;">
                <p style="margin: 4px 0;"><strong>Pass Reference:</strong> #${passCode}</p>
                <p style="margin: 4px 0;"><strong>Venue:</strong> ${eventVenue}</p>
                <p style="margin: 4px 0;"><strong>Date &amp; Time (IST):</strong> ${eventDateIst}</p>
                <p style="margin: 4px 0;"><strong>Tickets:</strong> ${booking.tickets}</p>
                <p style="margin: 4px 0;"><strong>Total Paid:</strong> ${totalFormatted}</p>
              </div>
            </div>
          `,
          textContent: `Booking Confirmed (#${passCode}) for ${eventName} at ${eventVenue} on ${eventDateIst}. Tickets: ${booking.tickets}, Total: ${totalFormatted}.`,
        })
        .catch((err) => console.error('Failed to send user booking confirmation email:', err));
    }

    if (this.adminNotificationEmail) {
      this.emailService
        ?.sendEmail({
          to: this.adminNotificationEmail,
          subject: `New Booking: ${eventName} (${booking.tickets} tickets) - #${passCode}`,
          htmlContent: `
            <div style="font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px;">
              <h2 style="margin: 0 0 8px; color: #0f172a;">New Ticket Booking Alert</h2>
              <p style="margin: 0 0 16px; color: #475569; font-size: 14px;">
                A new booking was just confirmed for <strong>${eventName}</strong>.
              </p>
              <div style="background: #f8fafc; border-radius: 10px; padding: 16px; font-size: 14px; color: #1e293b;">
                <p style="margin: 4px 0;"><strong>Pass Reference:</strong> #${passCode}</p>
                <p style="margin: 4px 0;"><strong>Date &amp; Time (IST):</strong> ${eventDateIst}</p>
                <p style="margin: 4px 0;"><strong>Attendee:</strong> ${attendee?.name ?? 'N/A'} (${attendee?.email ?? 'N/A'})</p>
                <p style="margin: 4px 0;"><strong>Phone:</strong> ${attendee?.phone ?? 'N/A'}</p>
                <p style="margin: 4px 0;"><strong>Tickets:</strong> ${booking.tickets}</p>
                <p style="margin: 4px 0;"><strong>Total Paid:</strong> ${totalFormatted}</p>
              </div>
            </div>
          `,
          textContent: `New Booking #${passCode} for ${eventName} (${eventDateIst}): ${booking.tickets} tickets (${totalFormatted}) by ${attendee?.name ?? 'User'} (${attendee?.email ?? ''}).`,
        })
        .catch((err) => console.error('Failed to send admin booking notification email:', err));
    }
  }

  async getMyBookings(
    userId: string,
    params: { page?: number; limit: number; cursor?: string },
  ): Promise<PaginatedResult<PublicBooking>> {
    const now = this.clock.now();
    const mapBooking = (item: {
      id: string;
      eventId: string;
      userId: string;
      tickets: number;
      totalPriceCents: number;
      status: 'confirmed' | 'cancelled';
      bookedAt: Date;
      cancelledAt: Date | null;
      event: {
        id: string;
        name: string;
        eventCode: string;
        venue: string;
        dateTime: Date;
        imageUrl: string | null;
        description: string | null;
      };
    }): PublicBooking => ({
      id: item.id,
      eventId: item.eventId,
      userId: item.userId,
      tickets: item.tickets,
      totalPrice: centsToNumber(item.totalPriceCents),
      status: item.status,
      bookedAt: item.bookedAt.toISOString(),
      cancelledAt: item.cancelledAt ? item.cancelledAt.toISOString() : null,
      canCancel: item.status === 'confirmed' && item.event.dateTime.getTime() > now.getTime(),
      event: {
        id: item.event.id,
        name: item.event.name,
        eventCode: item.event.eventCode,
        venue: item.event.venue,
        dateTime: item.event.dateTime.toISOString(),
        imageUrl: item.event.imageUrl,
        description: item.event.description,
      },
    });

    if (params.cursor !== undefined) {
      const decoded = decodeCursor(params.cursor);
      const { items, total, hasMore } = await this.bookingModel.findByUserIdByCursor(
        userId,
        params.limit,
        decoded,
      );
      const last = items[items.length - 1];
      return {
        data: items.map(mapBooking),
        pagination: {
          page: null,
          limit: params.limit,
          total,
          totalPages: null,
        },
        nextCursor: hasMore && last ? encodeCursor({ sortKey: last.sortKey, id: last.id }) : null,
        hasMore,
      };
    }

    const page = params.page ?? 1;
    const { items, total } = await this.bookingModel.findByUserId(userId, page, params.limit);
    const hasMore = page * params.limit < total && items.length > 0;
    const last = items[items.length - 1];

    return {
      data: items.map(mapBooking),
      pagination: {
        page,
        limit: params.limit,
        total,
        totalPages: total === 0 ? 0 : Math.ceil(total / params.limit),
      },
      nextCursor:
        hasMore && last
          ? encodeCursor({
              sortKey:
                'sortKey' in last && typeof last.sortKey === 'string'
                  ? last.sortKey
                  : last.bookedAt.toISOString(),
              id: last.id,
            })
          : null,
      hasMore,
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
