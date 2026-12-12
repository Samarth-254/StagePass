import { Knex } from 'knex';
import { DecodedCursor } from '../utils/cursor';
import { centsToDbString, toCents } from '../utils/money';
import { TransactionContext } from '../utils/transaction';

export type BookingStatus = 'confirmed' | 'cancelled';

export interface BookingRecord {
  id: string;
  userId: string;
  eventId: string;
  tickets: number;
  totalPriceCents: number;
  status: BookingStatus;
  bookedAt: Date;
  cancelledAt: Date | null;
  attendeeName: string | null;
  attendeeEmail: string | null;
  attendeePhone: string | null;
}

export interface BookingEventSummary {
  id: string;
  name: string;
  eventCode: string;
  venue: string;
  dateTime: Date;
  imageUrl: string | null;
  description: string | null;
}

export interface BookingWithEventRecord extends BookingRecord {
  event: BookingEventSummary;
}

export interface BookingWithEventAndSortKey extends BookingWithEventRecord {
  sortKey: string;
}

export interface CreateBookingModelInput {
  userId: string;
  eventId: string;
  tickets: number;
  totalPriceCents: number;
  attendeeName?: string | null;
  attendeeEmail?: string | null;
  attendeePhone?: string | null;
  now: Date;
}

export interface AdminBookingRecord extends BookingRecord {
  accountUser: {
    id: string;
    name: string;
    email: string;
  };
  event: BookingEventSummary & { category: string };
}

export interface BookingRepository {
  create(data: CreateBookingModelInput, trx?: TransactionContext): Promise<BookingRecord>;
  findByUserId(
    userId: string,
    page: number,
    limit: number,
  ): Promise<{ items: BookingWithEventRecord[]; total: number }>;
  findByUserIdByCursor(
    userId: string,
    limit: number,
    cursor?: DecodedCursor,
  ): Promise<{ items: BookingWithEventAndSortKey[]; total: number; hasMore: boolean }>;
  findByIdWithEvent(
    id: string,
    trx?: TransactionContext,
  ): Promise<BookingWithEventRecord | null>;
  findByIdForUserForUpdate(
    id: string,
    userId: string,
    trx?: TransactionContext,
  ): Promise<BookingRecord | null>;
  markCancelledIfConfirmed(
    id: string,
    now: Date,
    trx?: TransactionContext,
  ): Promise<BookingRecord | null>;
  cancelConfirmedByEventId(
    eventId: string,
    now: Date,
    trx?: TransactionContext,
  ): Promise<number>;
}

interface BookingRow {
  id: string;
  user_id: string;
  event_id: string;
  tickets: number;
  total_price: string;
  status: BookingStatus;
  booked_at: Date;
  cancelled_at: Date | null;
  attendee_name: string | null;
  attendee_email: string | null;
  attendee_phone: string | null;
}

interface BookingWithEventRow extends BookingRow {
  event_name: string;
  event_code: string;
  event_venue: string;
  event_date_time: Date;
  event_image_url: string | null;
  event_description: string | null;
}

function mapRow(row: BookingRow): BookingRecord {
  return {
    id: row.id,
    userId: row.user_id,
    eventId: row.event_id,
    tickets: Number(row.tickets),
    totalPriceCents: toCents(row.total_price),
    status: row.status,
    bookedAt: new Date(row.booked_at),
    cancelledAt: row.cancelled_at ? new Date(row.cancelled_at) : null,
    attendeeName: row.attendee_name ?? null,
    attendeeEmail: row.attendee_email ?? null,
    attendeePhone: row.attendee_phone ?? null,
  };
}

/**
 * Knex-backed data access model for the bookings table.
 */
export class BookingModel implements BookingRepository {
  constructor(private readonly db: Knex) {}

  private query(trx?: TransactionContext) {
    return trx ? trx<BookingRow>('bookings') : this.db<BookingRow>('bookings');
  }

  async create(data: CreateBookingModelInput, trx?: TransactionContext): Promise<BookingRecord> {
    const [row] = await this.query(trx)
      .insert({
        user_id: data.userId,
        event_id: data.eventId,
        tickets: data.tickets,
        total_price: centsToDbString(data.totalPriceCents),
        status: 'confirmed',
        booked_at: data.now,
        attendee_name: data.attendeeName ?? null,
        attendee_email: data.attendeeEmail ?? null,
        attendee_phone: data.attendeePhone ?? null,
      })
      .returning('*');

    return mapRow(row);
  }

  async findByUserId(
    userId: string,
    page: number,
    limit: number,
  ): Promise<{ items: BookingWithEventAndSortKey[]; total: number }> {
    const countResult = await this.db('bookings')
      .where({ user_id: userId })
      .count<{ count: string }[]>('* as count');
    const total = Number(countResult[0]?.count ?? 0);

    const offset = (page - 1) * limit;
    const rows = (await this.db('bookings as b')
      .join('events as e', 'b.event_id', 'e.id')
      .where('b.user_id', userId)
      .select(
        'b.id',
        'b.user_id',
        'b.event_id',
        'b.tickets',
        'b.total_price',
        'b.status',
        'b.booked_at',
        'b.cancelled_at',
        'b.attendee_name',
        'b.attendee_email',
        'b.attendee_phone',
        'e.name as event_name',
        'e.event_code as event_code',
        'e.venue as event_venue',
        'e.date_time as event_date_time',
        'e.image_url as event_image_url',
        'e.description as event_description',
        this.db.raw(
          'to_char(b.booked_at AT TIME ZONE \'UTC\', \'YYYY-MM-DD"T"HH24:MI:SS.US"Z"\') as sort_key',
        ),
      )
      .orderBy([
        { column: 'b.booked_at', order: 'desc' },
        { column: 'b.id', order: 'desc' },
      ])
      .limit(limit)
      .offset(offset)) as Array<BookingWithEventRow & { sort_key: string }>;

    return {
      items: rows.map((row) => ({
        ...mapRow(row),
        sortKey: row.sort_key,
        event: {
          id: row.event_id,
          name: row.event_name,
          eventCode: row.event_code,
          venue: row.event_venue,
          dateTime: new Date(row.event_date_time),
          imageUrl: row.event_image_url ?? null,
          description: row.event_description ?? null,
        },
      })),
      total,
    };
  }

  async findByUserIdByCursor(
    userId: string,
    limit: number,
    cursor?: DecodedCursor,
  ): Promise<{ items: BookingWithEventAndSortKey[]; total: number; hasMore: boolean }> {
    const countResult = await this.db('bookings')
      .where({ user_id: userId })
      .count<{ count: string }[]>('* as count');
    const total = Number(countResult[0]?.count ?? 0);

    const rows = (await this.db('bookings as b')
      .join('events as e', 'b.event_id', 'e.id')
      .where('b.user_id', userId)
      .modify((qb) => {
        if (cursor) {
          qb.andWhereRaw('(b.booked_at, b.id) < (?::timestamptz, ?::uuid)', [
            cursor.sortKey,
            cursor.id,
          ]);
        }
      })
      .select(
        'b.id',
        'b.user_id',
        'b.event_id',
        'b.tickets',
        'b.total_price',
        'b.status',
        'b.booked_at',
        'b.cancelled_at',
        'b.attendee_name',
        'b.attendee_email',
        'b.attendee_phone',
        'e.name as event_name',
        'e.event_code as event_code',
        'e.venue as event_venue',
        'e.date_time as event_date_time',
        'e.image_url as event_image_url',
        'e.description as event_description',
        this.db.raw(
          'to_char(b.booked_at AT TIME ZONE \'UTC\', \'YYYY-MM-DD"T"HH24:MI:SS.US"Z"\') as sort_key',
        ),
      )
      .orderBy([
        { column: 'b.booked_at', order: 'desc' },
        { column: 'b.id', order: 'desc' },
      ])
      .limit(limit + 1)) as Array<BookingWithEventRow & { sort_key: string }>;

    const hasMore = rows.length > limit;
    const sliced = hasMore ? rows.slice(0, limit) : rows;

    return {
      items: sliced.map((row) => ({
        ...mapRow(row),
        sortKey: row.sort_key,
        event: {
          id: row.event_id,
          name: row.event_name,
          eventCode: row.event_code,
          venue: row.event_venue,
          dateTime: new Date(row.event_date_time),
          imageUrl: row.event_image_url ?? null,
          description: row.event_description ?? null,
        },
      })),
      total,
      hasMore,
    };
  }

  async findByIdWithEvent(
    id: string,
    trx?: TransactionContext,
  ): Promise<BookingWithEventRecord | null> {
    const conn = trx ?? this.db;
    const row = (await conn('bookings as b')
      .join('events as e', 'b.event_id', 'e.id')
      .where('b.id', id)
      .select(
        'b.id',
        'b.user_id',
        'b.event_id',
        'b.tickets',
        'b.total_price',
        'b.status',
        'b.booked_at',
        'b.cancelled_at',
        'b.attendee_name',
        'b.attendee_email',
        'b.attendee_phone',
        'e.name as event_name',
        'e.event_code as event_code',
        'e.venue as event_venue',
        'e.date_time as event_date_time',
        'e.image_url as event_image_url',
        'e.description as event_description',
      )
      .first()) as BookingWithEventRow | undefined;

    if (!row) return null;

    return {
      ...mapRow(row),
      event: {
        id: row.event_id,
        name: row.event_name,
        eventCode: row.event_code,
        venue: row.event_venue,
        dateTime: new Date(row.event_date_time),
        imageUrl: row.event_image_url ?? null,
        description: row.event_description ?? null,
      },
    };
  }

  async findByIdForUserForUpdate(
    id: string,
    userId: string,
    trx?: TransactionContext,
  ): Promise<BookingRecord | null> {
    const row = await this.query(trx).where({ id, user_id: userId }).forUpdate().first();
    return row ? mapRow(row) : null;
  }

  async markCancelledIfConfirmed(
    id: string,
    now: Date,
    trx?: TransactionContext,
  ): Promise<BookingRecord | null> {
    const [row] = await this.query(trx)
      .where({ id, status: 'confirmed' })
      .update({
        status: 'cancelled',
        cancelled_at: now,
      })
      .returning('*');

    return row ? mapRow(row) : null;
  }

  async cancelConfirmedByEventId(
    eventId: string,
    now: Date,
    trx?: TransactionContext,
  ): Promise<number> {
    return this.query(trx)
      .where({ event_id: eventId, status: 'confirmed' })
      .update({
        status: 'cancelled',
        cancelled_at: now,
      });
  }
}
