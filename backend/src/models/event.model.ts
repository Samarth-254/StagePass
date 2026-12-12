import { Knex } from 'knex';
import { DecodedCursor } from '../utils/cursor';
import { centsToDbString, toCents } from '../utils/money';
import { TransactionContext } from '../utils/transaction';

export type EventCategory = 'concert' | 'conference' | 'sports' | 'theatre';

export interface EventRecord {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  category: EventCategory;
  dateTime: Date;
  ticketPriceCents: number;
  totalSeats: number;
  seatsAvailable: number;
  imageUrl: string | null;
  description: string | null;
  deletedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface PublicEvent {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  category: EventCategory;
  dateTime: string;
  ticketPrice: number;
  totalSeats: number;
  seatsAvailable: number;
  imageUrl: string | null;
  description: string | null;
}

export interface PaginationMeta {
  page: number | null;
  limit: number;
  total: number;
  totalPages: number | null;
}

export interface PaginatedResult<T> {
  data: T[];
  pagination: PaginationMeta;
  nextCursor: string | null;
  hasMore: boolean;
}

export interface EventRecordWithSortKey extends EventRecord {
  sortKey: string;
}

export interface CreateEventModelInput {
  eventCode: string;
  name: string;
  venue: string;
  category: EventCategory;
  dateTime: Date;
  ticketPriceCents: number;
  totalSeats: number;
  imageUrl?: string | null;
  description?: string | null;
  now: Date;
}

export interface UpdateEventModelInput {
  eventCode?: string;
  name?: string;
  venue?: string;
  category?: EventCategory;
  dateTime?: Date;
  ticketPriceCents?: number;
  imageUrl?: string | null;
  description?: string | null;
}

export interface EventSearchFilters {
  name?: string;
  venue?: string;
  category?: EventCategory;
  dateFrom?: Date;
  dateTo?: Date;
  minPriceCents?: number;
  maxPriceCents?: number;
  page: number;
  limit: number;
}

export interface EventCursorSearchFilters {
  name?: string;
  venue?: string;
  category?: EventCategory;
  dateFrom?: Date;
  dateTo?: Date;
  minPriceCents?: number;
  maxPriceCents?: number;
  limit: number;
  cursor?: DecodedCursor;
}

export interface EventRepository {
  findById(id: string, trx?: TransactionContext): Promise<EventRecord | null>;
  findByCode(eventCode: string, trx?: TransactionContext): Promise<EventRecord | null>;
  create(data: CreateEventModelInput, trx?: TransactionContext): Promise<EventRecord>;
  listUpcoming(
    now: Date,
    page: number,
    limit: number,
  ): Promise<{ items: EventRecord[]; total: number }>;
  listUpcomingByCursor(
    now: Date,
    limit: number,
    cursor?: DecodedCursor,
  ): Promise<{ items: EventRecordWithSortKey[]; total: number; hasMore: boolean }>;
  searchUpcoming(
    now: Date,
    filters: EventSearchFilters,
  ): Promise<{ items: EventRecord[]; total: number }>;
  searchUpcomingByCursor(
    now: Date,
    filters: EventCursorSearchFilters,
  ): Promise<{ items: EventRecordWithSortKey[]; total: number; hasMore: boolean }>;
  updateById(
    id: string,
    data: UpdateEventModelInput,
    now: Date,
    trx?: TransactionContext,
  ): Promise<EventRecord | null>;
  softDelete(id: string, now: Date, trx?: TransactionContext): Promise<boolean>;
  addSeats(
    id: string,
    seats: number,
    now: Date,
    trx?: TransactionContext,
  ): Promise<EventRecord | null>;
  decrementSeatsIfAvailable(
    id: string,
    tickets: number,
    now: Date,
    trx?: TransactionContext,
  ): Promise<EventRecord | null>;
  findByIdForUpdate(id: string, trx?: TransactionContext): Promise<EventRecord | null>;
  incrementSeatsAvailable(
    id: string,
    tickets: number,
    now: Date,
    trx?: TransactionContext,
  ): Promise<EventRecord | null>;
}

interface EventRow {
  id: string;
  event_code: string;
  name: string;
  venue: string;
  category: EventCategory;
  date_time: Date;
  ticket_price: string;
  total_seats: number;
  seats_available: number;
  image_url: string | null;
  description: string | null;
  deleted_at: Date | null;
  created_at: Date;
  updated_at: Date;
}

function mapRow(row: EventRow): EventRecord {
  return {
    id: row.id,
    eventCode: row.event_code,
    name: row.name,
    venue: row.venue,
    category: row.category,
    dateTime: new Date(row.date_time),
    ticketPriceCents: toCents(row.ticket_price),
    totalSeats: Number(row.total_seats),
    seatsAvailable: Number(row.seats_available),
    imageUrl: row.image_url ?? null,
    description: row.description ?? null,
    deletedAt: row.deleted_at ? new Date(row.deleted_at) : null,
    createdAt: new Date(row.created_at),
    updatedAt: new Date(row.updated_at),
  };
}

function escapeLikePattern(input: string): string {
  return input.replace(/[\\%_]/g, '\\$&');
}

/**
 * Knex-backed data access model for the events table.
 */
export class EventModel implements EventRepository {
  constructor(private readonly db: Knex) {}

  private query(trx?: TransactionContext) {
    return trx ? trx<EventRow>('events') : this.db<EventRow>('events');
  }

  async findById(id: string, trx?: TransactionContext): Promise<EventRecord | null> {
    const row = await this.query(trx).where({ id }).whereNull('deleted_at').first();
    return row ? mapRow(row) : null;
  }

  async findByCode(eventCode: string, trx?: TransactionContext): Promise<EventRecord | null> {
    const row = await this.query(trx)
      .where({ event_code: eventCode.trim().toUpperCase() })
      .first();
    return row ? mapRow(row) : null;
  }

  async create(data: CreateEventModelInput, trx?: TransactionContext): Promise<EventRecord> {
    const [row] = await this.query(trx)
      .insert({
        event_code: data.eventCode.trim().toUpperCase(),
        name: data.name.trim(),
        venue: data.venue.trim(),
        category: data.category,
        date_time: data.dateTime,
        ticket_price: centsToDbString(data.ticketPriceCents),
        total_seats: data.totalSeats,
        seats_available: data.totalSeats,
        image_url: data.imageUrl ?? null,
        description: data.description ?? null,
        created_at: data.now,
        updated_at: data.now,
      })
      .returning('*');

    return mapRow(row);
  }

  async listUpcoming(
    now: Date,
    page: number,
    limit: number,
  ): Promise<{ items: EventRecordWithSortKey[]; total: number }> {
    return this.searchUpcoming(now, { page, limit });
  }

  async listUpcomingByCursor(
    now: Date,
    limit: number,
    cursor?: DecodedCursor,
  ): Promise<{ items: EventRecordWithSortKey[]; total: number; hasMore: boolean }> {
    return this.searchUpcomingByCursor(now, { limit, cursor });
  }

  async searchUpcomingByCursor(
    now: Date,
    filters: EventCursorSearchFilters,
  ): Promise<{ items: EventRecordWithSortKey[]; total: number; hasMore: boolean }> {
    const applyFilters = (qb: Knex.QueryBuilder) => {
      qb.whereNull('deleted_at').andWhere('date_time', '>', now);

      if (filters.name) {
        qb.andWhereRaw("name ILIKE ? ESCAPE '\\'", [`%${escapeLikePattern(filters.name)}%`]);
      }
      if (filters.venue) {
        qb.andWhereRaw("venue ILIKE ? ESCAPE '\\'", [`%${escapeLikePattern(filters.venue)}%`]);
      }
      if (filters.category) {
        qb.andWhere('category', filters.category);
      }
      if (filters.dateFrom) {
        qb.andWhere('date_time', '>=', filters.dateFrom);
      }
      if (filters.dateTo) {
        qb.andWhere('date_time', '<=', filters.dateTo);
      }
      if (filters.minPriceCents !== undefined) {
        qb.andWhere('ticket_price', '>=', centsToDbString(filters.minPriceCents));
      }
      if (filters.maxPriceCents !== undefined) {
        qb.andWhere('ticket_price', '<=', centsToDbString(filters.maxPriceCents));
      }
    };

    const countResult = await this.db('events')
      .where(applyFilters)
      .count<{ count: string }[]>('* as count');
    const total = Number(countResult[0]?.count ?? 0);

    const rows = (await this.db<EventRow>('events')
      .where(applyFilters)
      .modify((qb) => {
        if (filters.cursor) {
          qb.andWhereRaw('(date_time, id) > (?::timestamptz, ?::uuid)', [
            filters.cursor.sortKey,
            filters.cursor.id,
          ]);
        }
      })
      .select(
        '*',
        this.db.raw(
          'to_char(date_time AT TIME ZONE \'UTC\', \'YYYY-MM-DD"T"HH24:MI:SS.US"Z"\') as sort_key',
        ),
      )
      .orderBy([
        { column: 'date_time', order: 'asc' },
        { column: 'id', order: 'asc' },
      ])
      .limit(filters.limit + 1)) as Array<EventRow & { sort_key: string }>;

    const hasMore = rows.length > filters.limit;
    const sliced = hasMore ? rows.slice(0, filters.limit) : rows;

    return {
      items: sliced.map((row) => ({
        ...mapRow(row),
        sortKey: row.sort_key,
      })),
      total,
      hasMore,
    };
  }

  async searchUpcoming(
    now: Date,
    filters: EventSearchFilters,
  ): Promise<{ items: EventRecordWithSortKey[]; total: number }> {
    const applyFilters = (qb: Knex.QueryBuilder) => {
      qb.whereNull('deleted_at').andWhere('date_time', '>', now);

      if (filters.name) {
        qb.andWhereRaw("name ILIKE ? ESCAPE '\\'", [`%${escapeLikePattern(filters.name)}%`]);
      }
      if (filters.venue) {
        qb.andWhereRaw("venue ILIKE ? ESCAPE '\\'", [`%${escapeLikePattern(filters.venue)}%`]);
      }
      if (filters.category) {
        qb.andWhere('category', filters.category);
      }
      if (filters.dateFrom) {
        qb.andWhere('date_time', '>=', filters.dateFrom);
      }
      if (filters.dateTo) {
        qb.andWhere('date_time', '<=', filters.dateTo);
      }
      if (filters.minPriceCents !== undefined) {
        qb.andWhere('ticket_price', '>=', centsToDbString(filters.minPriceCents));
      }
      if (filters.maxPriceCents !== undefined) {
        qb.andWhere('ticket_price', '<=', centsToDbString(filters.maxPriceCents));
      }
    };

    const countResult = await this.db('events').where(applyFilters).count<{ count: string }[]>('* as count');
    const total = Number(countResult[0]?.count ?? 0);

    const offset = (filters.page - 1) * filters.limit;
    const rows = (await this.db<EventRow>('events')
      .where(applyFilters)
      .select(
        '*',
        this.db.raw(
          'to_char(date_time AT TIME ZONE \'UTC\', \'YYYY-MM-DD"T"HH24:MI:SS.US"Z"\') as sort_key',
        ),
      )
      .orderBy([
        { column: 'date_time', order: 'asc' },
        { column: 'id', order: 'asc' },
      ])
      .limit(filters.limit)
      .offset(offset)) as Array<EventRow & { sort_key: string }>;

    return {
      items: rows.map((row) => ({
        ...mapRow(row),
        sortKey: row.sort_key,
      })),
      total,
    };
  }

  async updateById(
    id: string,
    data: UpdateEventModelInput,
    now: Date,
    trx?: TransactionContext,
  ): Promise<EventRecord | null> {
    const updates: Record<string, unknown> = { updated_at: now };

    if (data.eventCode !== undefined) updates.event_code = data.eventCode.trim().toUpperCase();
    if (data.name !== undefined) updates.name = data.name.trim();
    if (data.venue !== undefined) updates.venue = data.venue.trim();
    if (data.category !== undefined) updates.category = data.category;
    if (data.dateTime !== undefined) updates.date_time = data.dateTime;
    if (data.ticketPriceCents !== undefined) {
      updates.ticket_price = centsToDbString(data.ticketPriceCents);
    }
    if (data.imageUrl !== undefined) updates.image_url = data.imageUrl;
    if (data.description !== undefined) updates.description = data.description;

    const [row] = await this.query(trx)
      .where({ id })
      .whereNull('deleted_at')
      .update(updates)
      .returning('*');

    return row ? mapRow(row) : null;
  }

  async softDelete(id: string, now: Date, trx?: TransactionContext): Promise<boolean> {
    const affected = await this.query(trx)
      .where({ id })
      .whereNull('deleted_at')
      .update({
        deleted_at: now,
        updated_at: now,
        seats_available: this.db.raw('total_seats'),
      });

    return affected > 0;
  }

  async addSeats(
    id: string,
    seats: number,
    now: Date,
    trx?: TransactionContext,
  ): Promise<EventRecord | null> {
    const conn = trx ?? this.db;
    const result = await conn.raw<{ rows: EventRow[] }>(
      `UPDATE events
       SET total_seats = total_seats + ?,
           seats_available = seats_available + ?,
           updated_at = ?
       WHERE id = ? AND deleted_at IS NULL
       RETURNING *`,
      [seats, seats, now, id],
    );

    const row = result.rows[0];
    return row ? mapRow(row) : null;
  }

  async decrementSeatsIfAvailable(
    id: string,
    tickets: number,
    now: Date,
    trx?: TransactionContext,
  ): Promise<EventRecord | null> {
    const conn = trx ?? this.db;
    const result = await conn.raw<{ rows: EventRow[] }>(
      `UPDATE events
       SET seats_available = seats_available - ?,
           updated_at = ?
       WHERE id = ?
         AND deleted_at IS NULL
         AND date_time > ?
         AND seats_available >= ?
       RETURNING *`,
      [tickets, now, id, now, tickets],
    );

    const row = result.rows[0];
    return row ? mapRow(row) : null;
  }

  async findByIdForUpdate(id: string, trx?: TransactionContext): Promise<EventRecord | null> {
    const row = await this.query(trx).where({ id }).forUpdate().first();
    return row ? mapRow(row) : null;
  }

  async incrementSeatsAvailable(
    id: string,
    tickets: number,
    now: Date,
    trx?: TransactionContext,
  ): Promise<EventRecord | null> {
    const conn = trx ?? this.db;
    const result = await conn.raw<{ rows: EventRow[] }>(
      `UPDATE events
       SET seats_available = seats_available + ?,
           updated_at = ?
       WHERE id = ?
       RETURNING *`,
      [tickets, now, id],
    );

    const row = result.rows[0];
    return row ? mapRow(row) : null;
  }
}
