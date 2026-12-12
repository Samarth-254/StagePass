import { ConflictError, NotFoundError, ValidationError } from '../errors/AppError';
import {
  EventCategory,
  EventRecord,
  EventRepository,
  PaginatedResult,
  PublicEvent,
} from '../models/event.model';
import { Clock } from '../utils/clock';
import { decodeCursor, encodeCursor } from '../utils/cursor';
import { centsToNumber, toCents } from '../utils/money';
import { TransactionContext, TransactionManager } from '../utils/transaction';
import { createEventSchema } from '../validators/event.validator';

export interface EventBookingCanceller {
  cancelConfirmedByEventId(
    eventId: string,
    now: Date,
    trx?: TransactionContext,
  ): Promise<number>;
}

export interface CreateEventInput {
  eventCode: string;
  name: string;
  venue: string;
  category: EventCategory;
  dateTime: string;
  ticketPrice: number;
  totalSeats: number;
  imageUrl?: string | null;
  description?: string | null;
}

export interface UpdateEventInput {
  eventCode?: string;
  name?: string;
  venue?: string;
  category?: EventCategory;
  dateTime?: string;
  ticketPrice?: number;
  imageUrl?: string | null;
  description?: string | null;
}

export interface SearchEventsInput {
  name?: string;
  venue?: string;
  category?: EventCategory;
  dateFrom?: string;
  dateTo?: string;
  minPrice?: number;
  maxPrice?: number;
  page?: number;
  limit: number;
  cursor?: string;
}

export function toPublicEvent(event: EventRecord): PublicEvent {
  return {
    id: event.id,
    eventCode: event.eventCode,
    name: event.name,
    venue: event.venue,
    category: event.category,
    dateTime: event.dateTime.toISOString(),
    ticketPrice: centsToNumber(event.ticketPriceCents),
    totalSeats: event.totalSeats,
    seatsAvailable: event.seatsAvailable,
    imageUrl: event.imageUrl,
    description: event.description,
  };
}

function isUniqueViolation(err: unknown): boolean {
  return (
    typeof err === 'object' &&
    err !== null &&
    'code' in err &&
    (err as { code?: unknown }).code === '23505'
  );
}

/**
 * Encapsulates event catalog business rules, search, updates, capacity additions, and soft deletion.
 */
export class EventService {
  constructor(
    private readonly eventModel: EventRepository,
    private readonly bookingModel: EventBookingCanceller,
    private readonly txManager: TransactionManager,
    private readonly clock: Clock,
  ) {}

  /**
   * Dry-run validation for event creation without persisting anything.
   * Reuses the exact createEventSchema, future-date rule, and eventCode uniqueness check.
   */
  async validateCreateCandidate(
    candidate: unknown,
  ): Promise<
    | { valid: true; data: CreateEventInput }
    | { valid: false; errors: Array<{ field: string; code: string; message: string }> }
  > {
    const parsed = createEventSchema.safeParse(candidate);
    if (!parsed.success) {
      return {
        valid: false,
        errors: parsed.error.issues.map((issue) => ({
          field: issue.path[0] ? String(issue.path[0]) : 'event',
          code: 'VALIDATION_ERROR',
          message: issue.message,
        })),
      };
    }

    const errors: Array<{ field: string; code: string; message: string }> = [];
    const now = this.clock.now();
    const parsedDate = new Date(parsed.data.dateTime);
    if (Number.isNaN(parsedDate.getTime()) || parsedDate.getTime() <= now.getTime()) {
      errors.push({
        field: 'dateTime',
        code: 'VALIDATION_ERROR',
        message: 'Event dateTime must be in the future',
      });
    }

    const existing = await this.eventModel.findByCode(parsed.data.eventCode);
    if (existing) {
      errors.push({
        field: 'eventCode',
        code: 'EVENT_CODE_EXISTS',
        message: `Event code "${parsed.data.eventCode}" already exists`,
      });
    }

    if (errors.length > 0) {
      return { valid: false, errors };
    }

    return { valid: true, data: parsed.data };
  }

  async createEvent(input: CreateEventInput): Promise<PublicEvent> {
    const now = this.clock.now();
    const parsedDate = new Date(input.dateTime);
    if (parsedDate.getTime() <= now.getTime()) {
      throw new ValidationError('Event dateTime must be in the future');
    }

    const normalizedCode = input.eventCode.trim().toUpperCase();
    const existing = await this.eventModel.findByCode(normalizedCode);
    if (existing) {
      throw new ConflictError(
        `Event code "${normalizedCode}" already exists`,
        undefined,
        'EVENT_CODE_EXISTS',
      );
    }

    try {
      const created = await this.eventModel.create({
        eventCode: normalizedCode,
        name: input.name.trim(),
        venue: input.venue.trim(),
        category: input.category,
        dateTime: parsedDate,
        ticketPriceCents: toCents(input.ticketPrice),
        totalSeats: input.totalSeats,
        imageUrl: input.imageUrl ?? null,
        description: input.description ?? null,
        now,
      });
      return toPublicEvent(created);
    } catch (err) {
      if (isUniqueViolation(err)) {
        throw new ConflictError(
          `Event code "${normalizedCode}" already exists`,
          undefined,
          'EVENT_CODE_EXISTS',
        );
      }
      throw err;
    }
  }

  async listEvents(params: {
    page?: number;
    limit: number;
    cursor?: string;
  }): Promise<PaginatedResult<PublicEvent>> {
    const now = this.clock.now();
    if (params.cursor !== undefined) {
      const decoded = decodeCursor(params.cursor);
      const { items, total, hasMore } = await this.eventModel.listUpcomingByCursor(
        now,
        params.limit,
        decoded,
      );
      const last = items[items.length - 1];
      return {
        data: items.map(toPublicEvent),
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
    const { items, total } = await this.eventModel.listUpcoming(now, page, params.limit);
    const hasMore = page * params.limit < total && items.length > 0;
    const last = items[items.length - 1];
    return {
      data: items.map(toPublicEvent),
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
                  : last.dateTime.toISOString(),
              id: last.id,
            })
          : null,
      hasMore,
    };
  }

  async searchEvents(params: SearchEventsInput): Promise<PaginatedResult<PublicEvent>> {
    const now = this.clock.now();
    const dateFrom = params.dateFrom ? new Date(params.dateFrom) : undefined;
    const dateTo = params.dateTo ? new Date(params.dateTo) : undefined;

    if (dateFrom && dateTo && dateFrom.getTime() > dateTo.getTime()) {
      throw new ValidationError('dateFrom must not be after dateTo');
    }

    const minPriceCents = params.minPrice !== undefined ? toCents(params.minPrice) : undefined;
    const maxPriceCents = params.maxPrice !== undefined ? toCents(params.maxPrice) : undefined;

    if (minPriceCents !== undefined && maxPriceCents !== undefined && minPriceCents > maxPriceCents) {
      throw new ValidationError('minPrice must not exceed maxPrice');
    }

    if (params.cursor !== undefined) {
      const decoded = decodeCursor(params.cursor);
      const { items, total, hasMore } = await this.eventModel.searchUpcomingByCursor(now, {
        name: params.name,
        venue: params.venue,
        category: params.category,
        dateFrom,
        dateTo,
        minPriceCents,
        maxPriceCents,
        limit: params.limit,
        cursor: decoded,
      });
      const last = items[items.length - 1];
      return {
        data: items.map(toPublicEvent),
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
    const { items, total } = await this.eventModel.searchUpcoming(now, {
      name: params.name,
      venue: params.venue,
      category: params.category,
      dateFrom,
      dateTo,
      minPriceCents,
      maxPriceCents,
      page,
      limit: params.limit,
    });

    const hasMore = page * params.limit < total && items.length > 0;
    const last = items[items.length - 1];
    return {
      data: items.map(toPublicEvent),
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
                  : last.dateTime.toISOString(),
              id: last.id,
            })
          : null,
      hasMore,
    };
  }

  async getEventById(id: string): Promise<PublicEvent> {
    const event = await this.eventModel.findById(id);
    if (!event) {
      throw new NotFoundError('Event not found', undefined, 'EVENT_NOT_FOUND');
    }
    return toPublicEvent(event);
  }

  async updateEvent(id: string, input: UpdateEventInput): Promise<PublicEvent> {
    const now = this.clock.now();
    const existing = await this.eventModel.findById(id);
    if (!existing) {
      throw new NotFoundError('Event not found', undefined, 'EVENT_NOT_FOUND');
    }

    if (existing.dateTime.getTime() <= now.getTime()) {
      throw new ConflictError(
        'Cannot update an event that has already started',
        undefined,
        'EVENT_ALREADY_STARTED',
      );
    }

    let parsedDate: Date | undefined;
    if (input.dateTime !== undefined) {
      parsedDate = new Date(input.dateTime);
      if (parsedDate.getTime() <= now.getTime()) {
        throw new ValidationError('Event dateTime must be in the future');
      }
    }

    let normalizedCode: string | undefined;
    if (input.eventCode !== undefined) {
      normalizedCode = input.eventCode.trim().toUpperCase();
      if (normalizedCode !== existing.eventCode) {
        const collision = await this.eventModel.findByCode(normalizedCode);
        if (collision && collision.id !== id) {
          throw new ConflictError(
            `Event code "${normalizedCode}" already exists`,
            undefined,
            'EVENT_CODE_EXISTS',
          );
        }
      }
    }

    try {
      const updated = await this.eventModel.updateById(
        id,
        {
          eventCode: normalizedCode,
          name: input.name,
          venue: input.venue,
          category: input.category,
          dateTime: parsedDate,
          ticketPriceCents:
            input.ticketPrice !== undefined ? toCents(input.ticketPrice) : undefined,
          imageUrl: input.imageUrl,
          description: input.description,
        },
        now,
      );

      if (!updated) {
        throw new NotFoundError('Event not found', undefined, 'EVENT_NOT_FOUND');
      }

      return toPublicEvent(updated);
    } catch (err) {
      if (isUniqueViolation(err) && normalizedCode) {
        throw new ConflictError(
          `Event code "${normalizedCode}" already exists`,
          undefined,
          'EVENT_CODE_EXISTS',
        );
      }
      throw err;
    }
  }

  async deleteEvent(id: string): Promise<void> {
    const now = this.clock.now();

    await this.txManager.run(async (trx) => {
      const deleted = await this.eventModel.softDelete(id, now, trx);
      if (!deleted) {
        throw new NotFoundError('Event not found', undefined, 'EVENT_NOT_FOUND');
      }

      await this.bookingModel.cancelConfirmedByEventId(id, now, trx);
    });
  }

  async addSeats(id: string, seats: number): Promise<PublicEvent> {
    const now = this.clock.now();
    const existing = await this.eventModel.findById(id);
    if (!existing) {
      throw new NotFoundError('Event not found', undefined, 'EVENT_NOT_FOUND');
    }

    if (existing.dateTime.getTime() <= now.getTime()) {
      throw new ConflictError(
        'Cannot add seats to an event that has already started',
        undefined,
        'EVENT_ALREADY_STARTED',
      );
    }

    const updated = await this.eventModel.addSeats(id, seats, now);
    if (!updated) {
      throw new NotFoundError('Event not found', undefined, 'EVENT_NOT_FOUND');
    }

    return toPublicEvent(updated);
  }
}
