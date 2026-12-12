import { randomUUID } from 'crypto';
import {
  CreateEventModelInput,
  EventCursorSearchFilters,
  EventRecord,
  EventRecordWithSortKey,
  EventRepository,
  EventSearchFilters,
  UpdateEventModelInput,
} from '../../src/models/event.model';
import { DecodedCursor } from '../../src/utils/cursor';
import { TransactionContext } from '../../src/utils/transaction';

/**
 * In-memory fake implementation of EventRepository for isolated EventService unit tests.
 */
export class FakeEventModel implements EventRepository {
  public events: EventRecord[] = [];

  async findById(id: string, _trx?: TransactionContext): Promise<EventRecord | null> {
    return this.events.find((e) => e.id === id && e.deletedAt === null) ?? null;
  }

  async findByCode(eventCode: string, _trx?: TransactionContext): Promise<EventRecord | null> {
    const normalized = eventCode.trim().toUpperCase();
    return this.events.find((e) => e.eventCode === normalized) ?? null;
  }

  async create(data: CreateEventModelInput, _trx?: TransactionContext): Promise<EventRecord> {
    const normalizedCode = data.eventCode.trim().toUpperCase();
    if (this.events.some((e) => e.eventCode === normalizedCode)) {
      throw Object.assign(new Error('duplicate event_code'), { code: '23505' });
    }

    const record: EventRecord = {
      id: randomUUID(),
      eventCode: normalizedCode,
      name: data.name.trim(),
      venue: data.venue.trim(),
      category: data.category,
      dateTime: new Date(data.dateTime),
      ticketPriceCents: data.ticketPriceCents,
      totalSeats: data.totalSeats,
      seatsAvailable: data.totalSeats,
      imageUrl: data.imageUrl ?? null,
      description: data.description ?? null,
      deletedAt: null,
      createdAt: new Date(data.now),
      updatedAt: new Date(data.now),
    };
    this.events.push(record);
    return record;
  }

  async listUpcoming(
    now: Date,
    page: number,
    limit: number,
  ): Promise<{ items: EventRecord[]; total: number }> {
    const matching = this.events
      .filter((e) => e.deletedAt === null && e.dateTime.getTime() > now.getTime())
      .sort((a, b) => a.dateTime.getTime() - b.dateTime.getTime() || a.id.localeCompare(b.id));

    const offset = (page - 1) * limit;
    return {
      items: matching.slice(offset, offset + limit),
      total: matching.length,
    };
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
    const matching = this.events
      .filter((e) => {
        if (e.deletedAt !== null || e.dateTime.getTime() <= now.getTime()) return false;
        if (filters.name && !e.name.toLowerCase().includes(filters.name.toLowerCase())) return false;
        if (filters.venue && !e.venue.toLowerCase().includes(filters.venue.toLowerCase()))
          return false;
        if (filters.category && e.category !== filters.category) return false;
        if (filters.dateFrom && e.dateTime.getTime() < filters.dateFrom.getTime()) return false;
        if (filters.dateTo && e.dateTime.getTime() > filters.dateTo.getTime()) return false;
        if (
          filters.minPriceCents !== undefined &&
          e.ticketPriceCents < filters.minPriceCents
        )
          return false;
        if (
          filters.maxPriceCents !== undefined &&
          e.ticketPriceCents > filters.maxPriceCents
        )
          return false;
        return true;
      })
      .sort((a, b) => a.dateTime.getTime() - b.dateTime.getTime() || a.id.localeCompare(b.id));

    const afterCursor = filters.cursor
      ? matching.filter((e) => {
          const cursorMs = new Date(filters.cursor!.sortKey).getTime();
          const evMs = e.dateTime.getTime();
          return evMs > cursorMs || (evMs === cursorMs && e.id > filters.cursor!.id);
        })
      : matching;

    const hasMore = afterCursor.length > filters.limit;
    const sliced = afterCursor.slice(0, filters.limit);
    return {
      items: sliced.map((e) => ({
        ...e,
        sortKey: e.dateTime.toISOString(),
      })),
      total: matching.length,
      hasMore,
    };
  }

  async searchUpcoming(
    now: Date,
    filters: EventSearchFilters,
  ): Promise<{ items: EventRecord[]; total: number }> {
    const matching = this.events
      .filter((e) => {
        if (e.deletedAt !== null || e.dateTime.getTime() <= now.getTime()) return false;
        if (filters.name && !e.name.toLowerCase().includes(filters.name.toLowerCase())) return false;
        if (filters.venue && !e.venue.toLowerCase().includes(filters.venue.toLowerCase()))
          return false;
        if (filters.category && e.category !== filters.category) return false;
        if (filters.dateFrom && e.dateTime.getTime() < filters.dateFrom.getTime()) return false;
        if (filters.dateTo && e.dateTime.getTime() > filters.dateTo.getTime()) return false;
        if (
          filters.minPriceCents !== undefined &&
          e.ticketPriceCents < filters.minPriceCents
        )
          return false;
        if (
          filters.maxPriceCents !== undefined &&
          e.ticketPriceCents > filters.maxPriceCents
        )
          return false;
        return true;
      })
      .sort((a, b) => a.dateTime.getTime() - b.dateTime.getTime() || a.id.localeCompare(b.id));

    const offset = (filters.page - 1) * filters.limit;
    return {
      items: matching.slice(offset, offset + filters.limit),
      total: matching.length,
    };
  }

  async updateById(
    id: string,
    data: UpdateEventModelInput,
    now: Date,
    _trx?: TransactionContext,
  ): Promise<EventRecord | null> {
    const event = this.events.find((e) => e.id === id && e.deletedAt === null);
    if (!event) return null;

    if (data.eventCode !== undefined) {
      const normalized = data.eventCode.trim().toUpperCase();
      if (this.events.some((e) => e.id !== id && e.eventCode === normalized)) {
        throw Object.assign(new Error('duplicate event_code'), { code: '23505' });
      }
      event.eventCode = normalized;
    }
    if (data.name !== undefined) event.name = data.name.trim();
    if (data.venue !== undefined) event.venue = data.venue.trim();
    if (data.category !== undefined) event.category = data.category;
    if (data.dateTime !== undefined) event.dateTime = new Date(data.dateTime);
    if (data.ticketPriceCents !== undefined) event.ticketPriceCents = data.ticketPriceCents;
    if (data.imageUrl !== undefined) event.imageUrl = data.imageUrl;
    if (data.description !== undefined) event.description = data.description;
    event.updatedAt = new Date(now);

    return event;
  }

  async softDelete(id: string, now: Date, _trx?: TransactionContext): Promise<boolean> {
    const event = this.events.find((e) => e.id === id && e.deletedAt === null);
    if (!event) return false;
    event.deletedAt = new Date(now);
    event.seatsAvailable = event.totalSeats;
    event.updatedAt = new Date(now);
    return true;
  }

  async addSeats(
    id: string,
    seats: number,
    now: Date,
    _trx?: TransactionContext,
  ): Promise<EventRecord | null> {
    const event = this.events.find((e) => e.id === id && e.deletedAt === null);
    if (!event) return null;
    event.totalSeats += seats;
    event.seatsAvailable += seats;
    event.updatedAt = new Date(now);
    return event;
  }

  async decrementSeatsIfAvailable(
    id: string,
    tickets: number,
    now: Date,
    _trx?: TransactionContext,
  ): Promise<EventRecord | null> {
    const event = this.events.find(
      (e) =>
        e.id === id &&
        e.deletedAt === null &&
        e.dateTime.getTime() > now.getTime() &&
        e.seatsAvailable >= tickets,
    );
    if (!event) return null;
    event.seatsAvailable -= tickets;
    event.updatedAt = new Date(now);
    return event;
  }

  async findByIdForUpdate(id: string, trx?: TransactionContext): Promise<EventRecord | null> {
    return this.findById(id, trx);
  }

  async incrementSeatsAvailable(
    id: string,
    tickets: number,
    now: Date,
    _trx?: TransactionContext,
  ): Promise<EventRecord | null> {
    const event = this.events.find((e) => e.id === id);
    if (!event) return null;
    if (event.seatsAvailable + tickets > event.totalSeats) {
      throw new Error('events_seats_available_range constraint violated');
    }
    event.seatsAvailable += tickets;
    event.updatedAt = new Date(now);
    return event;
  }
}
