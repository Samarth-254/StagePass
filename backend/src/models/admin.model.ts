import { Knex } from 'knex';
import { toCents } from '../utils/money';
import { BookingStatus } from './booking.model';
import { EventCategory } from './event.model';

export interface CategoryAnalyticsRow {
  category: EventCategory;
  eventsCount: number;
  ticketsSold: number;
  revenueCents: number;
}

export interface TopEventAnalyticsRow {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  category: EventCategory;
  dateTime: Date;
  ticketPriceCents: number;
  totalSeats: number;
  seatsAvailable: number;
  ticketsSold: number;
  revenueCents: number;
}

export interface DailyBookingAnalyticsRow {
  date: string;
  bookingsCount: number;
  ticketsSold: number;
  revenueCents: number;
}

export interface AdminAnalyticsRecord {
  totalEvents: number;
  upcomingEvents: number;
  totalRevenueCents: number;
  totalTicketsSold: number;
  confirmedBookingsCount: number;
  cancelledBookingsCount: number;
  totalSeats: number;
  seatsAvailable: number;
  revenueByCategory: CategoryAnalyticsRow[];
  topEvents: TopEventAnalyticsRow[];
  dailyBookings: DailyBookingAnalyticsRow[];
}

export interface AdminBookingItemRecord {
  id: string;
  eventId: string;
  userId: string;
  tickets: number;
  totalPriceCents: number;
  status: BookingStatus;
  bookedAt: Date;
  cancelledAt: Date | null;
  checkedInAt: Date | null;
  attendeeName: string | null;
  attendeeEmail: string | null;
  attendeePhone: string | null;
  accountUser: {
    id: string;
    name: string;
    email: string;
  };
  event: {
    id: string;
    eventCode: string;
    name: string;
    venue: string;
    category: EventCategory;
    dateTime: Date;
  };
}

/**
 * Knex-backed read model for admin analytics and cross-platform booking inspection.
 */
export class AdminModel {
  constructor(private readonly db: Knex) {}

  async getAnalytics(now: Date): Promise<AdminAnalyticsRecord> {
    const eventStats = await this.db('events')
      .whereNull('deleted_at')
      .select(
        this.db.raw('COUNT(*)::int AS total_events'),
        this.db.raw('COUNT(*) FILTER (WHERE date_time > ?)::int AS upcoming_events', [now]),
        this.db.raw('COALESCE(SUM(total_seats), 0)::int AS total_seats'),
        this.db.raw('COALESCE(SUM(seats_available), 0)::int AS seats_available'),
      )
      .first();

    const bookingStats = await this.db('bookings')
      .select(
        this.db.raw("COALESCE(SUM(total_price) FILTER (WHERE status = 'confirmed'), 0)::text AS total_revenue"),
        this.db.raw("COALESCE(SUM(tickets) FILTER (WHERE status = 'confirmed'), 0)::int AS total_tickets_sold"),
        this.db.raw("COUNT(*) FILTER (WHERE status = 'confirmed')::int AS confirmed_count"),
        this.db.raw("COUNT(*) FILTER (WHERE status = 'cancelled')::int AS cancelled_count"),
      )
      .first();

    const categoryRows = (await this.db('events as e')
      .leftJoin('bookings as b', function () {
        this.on('b.event_id', '=', 'e.id').andOnVal('b.status', '=', 'confirmed');
      })
      .whereNull('e.deleted_at')
      .groupBy('e.category')
      .select(
        'e.category',
        this.db.raw('COUNT(DISTINCT e.id)::int AS events_count'),
        this.db.raw('COALESCE(SUM(b.tickets), 0)::int AS tickets_sold'),
        this.db.raw('COALESCE(SUM(b.total_price), 0)::text AS revenue'),
      )) as Array<{
      category: EventCategory;
      events_count: number;
      tickets_sold: number;
      revenue: string;
    }>;

    const topEventRows = (await this.db('events as e')
      .leftJoin('bookings as b', function () {
        this.on('b.event_id', '=', 'e.id').andOnVal('b.status', '=', 'confirmed');
      })
      .whereNull('e.deleted_at')
      .groupBy('e.id')
      .select(
        'e.id',
        'e.event_code',
        'e.name',
        'e.venue',
        'e.category',
        'e.date_time',
        'e.ticket_price',
        'e.total_seats',
        'e.seats_available',
        this.db.raw('COALESCE(SUM(b.tickets), 0)::int AS tickets_sold'),
        this.db.raw('COALESCE(SUM(b.total_price), 0)::text AS revenue'),
      )
      .orderByRaw('COALESCE(SUM(b.total_price), 0) DESC, COALESCE(SUM(b.tickets), 0) DESC')
      .limit(5)) as Array<{
      id: string;
      event_code: string;
      name: string;
      venue: string;
      category: EventCategory;
      date_time: Date;
      ticket_price: string;
      total_seats: number;
      seats_available: number;
      tickets_sold: number;
      revenue: string;
    }>;

    const sevenDaysAgo = new Date(now.getTime() - 6 * 24 * 60 * 60 * 1000);
    sevenDaysAgo.setUTCHours(0, 0, 0, 0);

    const dailyRows = (await this.db('bookings')
      .where('status', 'confirmed')
      .andWhere('booked_at', '>=', sevenDaysAgo)
      .groupByRaw("TO_CHAR(booked_at AT TIME ZONE 'UTC', 'YYYY-MM-DD')")
      .select(
        this.db.raw("TO_CHAR(booked_at AT TIME ZONE 'UTC', 'YYYY-MM-DD') AS day"),
        this.db.raw('COUNT(*)::int AS bookings_count'),
        this.db.raw('COALESCE(SUM(tickets), 0)::int AS tickets_sold'),
        this.db.raw('COALESCE(SUM(total_price), 0)::text AS revenue'),
      )
      .orderBy('day', 'asc')) as Array<{
      day: string;
      bookings_count: number;
      tickets_sold: number;
      revenue: string;
    }>;

    const dailyMap = new Map(dailyRows.map((r) => [r.day, r]));
    const dailyBookings: DailyBookingAnalyticsRow[] = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(sevenDaysAgo.getTime() + i * 24 * 60 * 60 * 1000);
      const key = d.toISOString().slice(0, 10);
      const row = dailyMap.get(key);
      dailyBookings.push({
        date: key,
        bookingsCount: Number(row?.bookings_count ?? 0),
        ticketsSold: Number(row?.tickets_sold ?? 0),
        revenueCents: toCents(row?.revenue ?? '0'),
      });
    }

    return {
      totalEvents: Number(eventStats?.total_events ?? 0),
      upcomingEvents: Number(eventStats?.upcoming_events ?? 0),
      totalRevenueCents: toCents(bookingStats?.total_revenue ?? '0'),
      totalTicketsSold: Number(bookingStats?.total_tickets_sold ?? 0),
      confirmedBookingsCount: Number(bookingStats?.confirmed_count ?? 0),
      cancelledBookingsCount: Number(bookingStats?.cancelled_count ?? 0),
      totalSeats: Number(eventStats?.total_seats ?? 0),
      seatsAvailable: Number(eventStats?.seats_available ?? 0),
      revenueByCategory: categoryRows.map((row) => ({
        category: row.category,
        eventsCount: Number(row.events_count),
        ticketsSold: Number(row.tickets_sold),
        revenueCents: toCents(row.revenue),
      })),
      topEvents: topEventRows.map((row) => ({
        id: row.id,
        eventCode: row.event_code,
        name: row.name,
        venue: row.venue,
        category: row.category,
        dateTime: new Date(row.date_time),
        ticketPriceCents: toCents(row.ticket_price),
        totalSeats: Number(row.total_seats),
        seatsAvailable: Number(row.seats_available),
        ticketsSold: Number(row.tickets_sold),
        revenueCents: toCents(row.revenue),
      })),
      dailyBookings,
    };
  }

  async listBookings(params: {
    eventId?: string;
    status?: BookingStatus;
    page: number;
    limit: number;
  }): Promise<{ items: AdminBookingItemRecord[]; total: number }> {
    const applyFilters = (qb: Knex.QueryBuilder) => {
      if (params.eventId) qb.where('b.event_id', params.eventId);
      if (params.status) qb.where('b.status', params.status);
    };

    const countResult = await this.db('bookings as b')
      .where(applyFilters)
      .count<{ count: string }[]>('* as count');
    const total = Number(countResult[0]?.count ?? 0);

    const offset = (params.page - 1) * params.limit;
    const rows = (await this.db('bookings as b')
      .join('users as u', 'b.user_id', 'u.id')
      .join('events as e', 'b.event_id', 'e.id')
      .where(applyFilters)
      .select(
        'b.id',
        'b.event_id',
        'b.user_id',
        'b.tickets',
        'b.total_price',
        'b.status',
        'b.booked_at',
        'b.cancelled_at',
        'b.checked_in_at',
        'b.attendee_name',
        'b.attendee_email',
        'b.attendee_phone',
        'u.name as user_name',
        'u.email as user_email',
        'e.event_code',
        'e.name as event_name',
        'e.venue as event_venue',
        'e.category as event_category',
        'e.date_time as event_date_time',
      )
      .orderBy([
        { column: 'b.booked_at', order: 'desc' },
        { column: 'b.id', order: 'desc' },
      ])
      .limit(params.limit)
      .offset(offset)) as Array<{
      id: string;
      event_id: string;
      user_id: string;
      tickets: number;
      total_price: string;
      status: BookingStatus;
      booked_at: Date;
      cancelled_at: Date | null;
      checked_in_at: Date | null;
      attendee_name: string | null;
      attendee_email: string | null;
      attendee_phone: string | null;
      user_name: string;
      user_email: string;
      event_code: string;
      event_name: string;
      event_venue: string;
      event_category: EventCategory;
      event_date_time: Date;
    }>;

    return {
      items: rows.map((row) => ({
        id: row.id,
        eventId: row.event_id,
        userId: row.user_id,
        tickets: Number(row.tickets),
        totalPriceCents: toCents(row.total_price),
        status: row.status,
        bookedAt: new Date(row.booked_at),
        cancelledAt: row.cancelled_at ? new Date(row.cancelled_at) : null,
        checkedInAt: row.checked_in_at ? new Date(row.checked_in_at) : null,
        attendeeName: row.attendee_name ?? null,
        attendeeEmail: row.attendee_email ?? null,
        attendeePhone: row.attendee_phone ?? null,
        accountUser: {
          id: row.user_id,
          name: row.user_name,
          email: row.user_email,
        },
        event: {
          id: row.event_id,
          eventCode: row.event_code,
          name: row.event_name,
          venue: row.event_venue,
          category: row.event_category,
          dateTime: new Date(row.event_date_time),
        },
      })),
      total,
    };
  }

  async findBookingForCheckIn(idOrPrefix: string): Promise<AdminBookingItemRecord | null> {
    const query = this.db('bookings as b')
      .join('users as u', 'b.user_id', 'u.id')
      .join('events as e', 'b.event_id', 'e.id')
      .select(
        'b.id',
        'b.event_id',
        'b.user_id',
        'b.tickets',
        'b.total_price',
        'b.status',
        'b.booked_at',
        'b.cancelled_at',
        'b.checked_in_at',
        'b.attendee_name',
        'b.attendee_email',
        'b.attendee_phone',
        'u.name as user_name',
        'u.email as user_email',
        'e.event_code',
        'e.name as event_name',
        'e.venue as event_venue',
        'e.category as event_category',
        'e.date_time as event_date_time',
      );

    if (idOrPrefix.length === 8) {
      query.whereRaw('LOWER(b.id::text) LIKE ?', [`${idOrPrefix.toLowerCase()}%`]);
    } else {
      query.where('b.id', idOrPrefix);
    }

    const row = (await query.first()) as
      | {
          id: string;
          event_id: string;
          user_id: string;
          tickets: number;
          total_price: string;
          status: BookingStatus;
          booked_at: Date;
          cancelled_at: Date | null;
          checked_in_at: Date | null;
          attendee_name: string | null;
          attendee_email: string | null;
          attendee_phone: string | null;
          user_name: string;
          user_email: string;
          event_code: string;
          event_name: string;
          event_venue: string;
          event_category: EventCategory;
          event_date_time: Date;
        }
      | undefined;

    if (!row) return null;

    return {
      id: row.id,
      eventId: row.event_id,
      userId: row.user_id,
      tickets: Number(row.tickets),
      totalPriceCents: toCents(row.total_price),
      status: row.status,
      bookedAt: new Date(row.booked_at),
      cancelledAt: row.cancelled_at ? new Date(row.cancelled_at) : null,
      checkedInAt: row.checked_in_at ? new Date(row.checked_in_at) : null,
      attendeeName: row.attendee_name ?? null,
      attendeeEmail: row.attendee_email ?? null,
      attendeePhone: row.attendee_phone ?? null,
      accountUser: {
        id: row.user_id,
        name: row.user_name,
        email: row.user_email,
      },
      event: {
        id: row.event_id,
        eventCode: row.event_code,
        name: row.event_name,
        venue: row.event_venue,
        category: row.event_category,
        dateTime: new Date(row.event_date_time),
      },
    };
  }

  async markCheckedIn(bookingId: string, now: Date): Promise<AdminBookingItemRecord | null> {
    const updatedRows = await this.db('bookings')
      .where({ id: bookingId, status: 'confirmed' })
      .whereNull('checked_in_at')
      .update({ checked_in_at: now });

    if (updatedRows === 0) {
      return null;
    }

    return this.findBookingForCheckIn(bookingId);
  }
}
