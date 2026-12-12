import { AdminModel } from '../models/admin.model';
import { BookingStatus } from '../models/booking.model';
import { Clock } from '../utils/clock';
import { centsToNumber } from '../utils/money';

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
}
