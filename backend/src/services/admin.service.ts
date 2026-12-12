import { ConflictError, NotFoundError, ValidationError } from '../errors/AppError';
import { AdminModel } from '../models/admin.model';
import { BookingStatus } from '../models/booking.model';
import { Clock } from '../utils/clock';
import { centsToNumber } from '../utils/money';

function formatIst(date: Date): string {
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

function escapeCsvCell(value: string | number | null | undefined): string {
  const raw = value === null || value === undefined ? '' : String(value);
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

function parseCheckInCode(rawCode: string): string | null {
  const trimmed = rawCode.trim();
  const withoutPrefix = trimmed.replace(/^STAGEPASS:/i, '').replace(/^#/, '').trim();
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(withoutPrefix)) {
    return withoutPrefix.toLowerCase();
  }
  if (/^[0-9a-f]{8}$/i.test(withoutPrefix)) {
    return withoutPrefix.toLowerCase();
  }
  return null;
}

/**
 * Provides platform-wide analytics and attendee booking reports for administrators.
 */
export class AdminService {
  constructor(
    private readonly adminModel: AdminModel,
    private readonly clock: Clock,
  ) {}

  async getAnalytics() {
    const now = this.clock.now();
    const raw = await this.adminModel.getAnalytics(now);

    return {
      totalEvents: raw.totalEvents,
      upcomingEvents: raw.upcomingEvents,
      totalRevenue: centsToNumber(raw.totalRevenueCents),
      totalTicketsSold: raw.totalTicketsSold,
      confirmedBookingsCount: raw.confirmedBookingsCount,
      cancelledBookingsCount: raw.cancelledBookingsCount,
      totalSeats: raw.totalSeats,
      seatsAvailable: raw.seatsAvailable,
      occupancyRate:
        raw.totalSeats > 0
          ? Number((((raw.totalSeats - raw.seatsAvailable) / raw.totalSeats) * 100).toFixed(1))
          : 0,
      revenueByCategory: raw.revenueByCategory.map((item) => ({
        category: item.category,
        eventsCount: item.eventsCount,
        ticketsSold: item.ticketsSold,
        revenue: centsToNumber(item.revenueCents),
      })),
      topEvents: raw.topEvents.map((ev) => ({
        id: ev.id,
        eventCode: ev.eventCode,
        name: ev.name,
        venue: ev.venue,
        category: ev.category,
        dateTime: ev.dateTime.toISOString(),
        ticketPrice: centsToNumber(ev.ticketPriceCents),
        totalSeats: ev.totalSeats,
        seatsAvailable: ev.seatsAvailable,
        ticketsSold: ev.ticketsSold,
        revenue: centsToNumber(ev.revenueCents),
      })),
      dailyBookings: raw.dailyBookings.map((day) => ({
        date: day.date,
        bookingsCount: day.bookingsCount,
        ticketsSold: day.ticketsSold,
        revenue: centsToNumber(day.revenueCents),
      })),
    };
  }

  async listBookings(params: {
    eventId?: string;
    status?: BookingStatus;
    page: number;
    limit: number;
  }) {
    const { items, total } = await this.adminModel.listBookings(params);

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
        checkedInAt: item.checkedInAt ? item.checkedInAt.toISOString() : null,
        attendeeName: item.attendeeName ?? item.accountUser.name,
        attendeeEmail: item.attendeeEmail ?? item.accountUser.email,
        attendeePhone: item.attendeePhone,
        accountUser: item.accountUser,
        event: {
          ...item.event,
          dateTime: item.event.dateTime.toISOString(),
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

  async checkInBooking(rawCode: string) {
    const parsedIdOrPrefix = parseCheckInCode(rawCode);
    if (!parsedIdOrPrefix) {
      throw new ValidationError(
        'Enter a valid 8-character Pass ID, booking UUID, or StagePass QR code.',
      );
    }

    const found = await this.adminModel.findBookingForCheckIn(parsedIdOrPrefix);
    if (!found) {
      throw new NotFoundError(
        'No booking found matching this pass code.',
        undefined,
        'BOOKING_NOT_FOUND',
      );
    }

    if (found.status === 'cancelled') {
      throw new ConflictError(
        'Cannot check in a cancelled booking.',
        undefined,
        'ALREADY_CANCELLED',
      );
    }

    if (found.checkedInAt) {
      throw new ConflictError(
        `Ticket already checked in at ${formatIst(found.checkedInAt)} IST.`,
        undefined,
        'ALREADY_CHECKED_IN',
      );
    }

    const updated = await this.adminModel.markCheckedIn(found.id, this.clock.now());
    if (!updated) {
      const latest = await this.adminModel.findBookingForCheckIn(found.id);
      if (latest?.status === 'cancelled') {
        throw new ConflictError(
          'Cannot check in a cancelled booking.',
          undefined,
          'ALREADY_CANCELLED',
        );
      }
      throw new ConflictError(
        latest?.checkedInAt
          ? `Ticket already checked in at ${formatIst(latest.checkedInAt)} IST.`
          : 'This ticket has already been checked in.',
        undefined,
        'ALREADY_CHECKED_IN',
      );
    }
    return {
      id: updated.id,
      passCode: `#${updated.id.slice(0, 8).toUpperCase()}`,
      attendeeName: updated.attendeeName ?? updated.accountUser.name,
      attendeeEmail: updated.attendeeEmail ?? updated.accountUser.email,
      attendeePhone: updated.attendeePhone,
      tickets: updated.tickets,
      status: updated.status,
      checkedInAt: updated.checkedInAt ? updated.checkedInAt.toISOString() : null,
      event: {
        ...updated.event,
        dateTime: updated.event.dateTime.toISOString(),
      },
    };
  }

  async exportBookingsCsv(params: { eventId?: string; status?: BookingStatus }): Promise<string> {
    const { items } = await this.adminModel.listBookings({
      eventId: params.eventId,
      status: params.status,
      page: 1,
      limit: 10000,
    });

    const header = [
      'Pass ID',
      'Attendee Name',
      'Attendee Email',
      'Attendee Phone',
      'Event Name',
      'Event Code',
      'Venue',
      'Event Date (IST)',
      'Tickets',
      'Total Paid (INR)',
      'Status',
      'Booked At (IST)',
      'Checked In At (IST)',
    ].join(',');

    const rows = items.map((item) =>
      [
        `#${item.id.slice(0, 8).toUpperCase()}`,
        item.attendeeName ?? item.accountUser.name,
        item.attendeeEmail ?? item.accountUser.email,
        item.attendeePhone ?? '',
        item.event.name,
        item.event.eventCode,
        item.event.venue,
        formatIst(item.event.dateTime),
        item.tickets,
        centsToNumber(item.totalPriceCents).toFixed(2),
        item.status,
        formatIst(item.bookedAt),
        item.checkedInAt ? formatIst(item.checkedInAt) : '',
      ]
        .map(escapeCsvCell)
        .join(','),
    );

    return `${[header, ...rows].join('\n')}\n`;
  }
}
