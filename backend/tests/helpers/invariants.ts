import { Knex } from 'knex';
import { toCents } from '../../src/utils/money';

export interface InvariantSnapshot {
  users: Array<{ id: string; email: string }>;
  events: Array<{
    id: string;
    eventCode: string;
    ticketPriceCents: number;
    totalSeats: number;
    seatsAvailable: number;
    deletedAt: Date | null;
  }>;
  bookings: Array<{
    id: string;
    eventId: string;
    tickets: number;
    totalPriceCents: number;
    status: 'confirmed' | 'cancelled';
    cancelledAt: Date | null;
  }>;
}

export interface InvariantCheckOptions {
  checkPrice?: boolean;
}

export interface HttpResponseCheckInput {
  status: number;
  bodyText: string;
  bodyJson?: unknown;
}

/**
 * Pure snapshot invariant checker: throws a descriptive Error on any violation.
 */
export function checkSnapshotInvariants(
  snapshot: InvariantSnapshot,
  options: InvariantCheckOptions = {},
): void {
  const checkPrice = options.checkPrice ?? true;

  const seenEmails = new Set<string>();
  for (const user of snapshot.users) {
    const normalized = user.email.trim().toLowerCase();
    if (seenEmails.has(normalized)) {
      throw new Error(`Invariant violation: duplicate user email "${normalized}"`);
    }
    seenEmails.add(normalized);
  }

  const seenCodes = new Set<string>();
  const eventMap = new Map<string, InvariantSnapshot['events'][number]>();
  for (const ev of snapshot.events) {
    const code = ev.eventCode.trim().toUpperCase();
    if (seenCodes.has(code)) {
      throw new Error(`Invariant violation: duplicate event_code "${code}"`);
    }
    seenCodes.add(code);
    eventMap.set(ev.id, ev);

    if (ev.seatsAvailable < 0 || ev.seatsAvailable > ev.totalSeats) {
      throw new Error(
        `Invariant violation: event ${ev.id} seats_available (${ev.seatsAvailable}) out of bounds [0, ${ev.totalSeats}]`,
      );
    }
  }

  const confirmedTicketsByEvent = new Map<string, number>();
  for (const bk of snapshot.bookings) {
    const ev = eventMap.get(bk.eventId);
    if (!ev) {
      throw new Error(`Invariant violation: booking ${bk.id} references missing event ${bk.eventId}`);
    }

    if (bk.status === 'confirmed') {
      if (bk.cancelledAt !== null) {
        throw new Error(`Invariant violation: confirmed booking ${bk.id} has non-null cancelled_at`);
      }
      if (ev.deletedAt !== null) {
        throw new Error(
          `Invariant violation: confirmed booking ${bk.id} belongs to soft-deleted event ${ev.id}`,
        );
      }
      confirmedTicketsByEvent.set(
        bk.eventId,
        (confirmedTicketsByEvent.get(bk.eventId) ?? 0) + bk.tickets,
      );
    } else if (bk.status === 'cancelled') {
      if (bk.cancelledAt === null) {
        throw new Error(`Invariant violation: cancelled booking ${bk.id} has null cancelled_at`);
      }
    }

    if (checkPrice && bk.totalPriceCents !== bk.tickets * ev.ticketPriceCents) {
      throw new Error(
        `Invariant violation: booking ${bk.id} total_price (${bk.totalPriceCents}) != ${bk.tickets} * ${ev.ticketPriceCents}`,
      );
    }
  }

  for (const ev of snapshot.events) {
    const confirmedSum = confirmedTicketsByEvent.get(ev.id) ?? 0;
    const expectedAvailable = ev.totalSeats - confirmedSum;
    if (ev.seatsAvailable !== expectedAvailable) {
      throw new Error(
        `Invariant violation: event ${ev.id} seat math mismatch (seats_available=${ev.seatsAvailable}, total_seats=${ev.totalSeats}, confirmed_sum=${confirmedSum})`,
      );
    }
  }
}

/**
 * Verifies an HTTP response never returns 5xx and every non-2xx uses standard error shape without leaks.
 */
export function assertCleanHttpResponse(res: HttpResponseCheckInput): void {
  if (res.status >= 500) {
    throw new Error(`Unexpected 5xx response (${res.status}): ${res.bodyText.slice(0, 200)}`);
  }

  if (res.status >= 400) {
    const body = res.bodyJson as { error?: { code?: unknown; message?: unknown } } | undefined;
    if (
      !body ||
      typeof body !== 'object' ||
      !body.error ||
      typeof body.error.code !== 'string' ||
      typeof body.error.message !== 'string'
    ) {
      throw new Error(`Non-2xx response (${res.status}) missing standard { error: { code, message } } shape`);
    }

    const lowered = res.bodyText.toLowerCase();
    if (
      lowered.includes('stack') ||
      lowered.includes('select ') ||
      lowered.includes('insert into') ||
      lowered.includes('at object.<anonymous>') ||
      lowered.includes('d:\\') ||
      lowered.includes('/src/')
    ) {
      throw new Error(`Error response (${res.status}) leaked internal details`);
    }
  }
}

/**
 * Loads full database state and verifies every invariant.
 */
export async function assertDbInvariants(
  db: Knex,
  options: InvariantCheckOptions = {},
): Promise<void> {
  const [users, events, bookings] = await Promise.all([
    db('users').select('id', 'email'),
    db('events').select(
      'id',
      'event_code',
      'ticket_price',
      'total_seats',
      'seats_available',
      'deleted_at',
    ),
    db('bookings').select('id', 'event_id', 'tickets', 'total_price', 'status', 'cancelled_at'),
  ]);

  const snapshot: InvariantSnapshot = {
    users: users.map((u) => ({ id: u.id, email: u.email })),
    events: events.map((e) => ({
      id: e.id,
      eventCode: e.event_code,
      ticketPriceCents: toCents(e.ticket_price),
      totalSeats: Number(e.total_seats),
      seatsAvailable: Number(e.seats_available),
      deletedAt: e.deleted_at ? new Date(e.deleted_at) : null,
    })),
    bookings: bookings.map((b) => ({
      id: b.id,
      eventId: b.event_id,
      tickets: Number(b.tickets),
      totalPriceCents: toCents(b.total_price),
      status: b.status,
      cancelledAt: b.cancelled_at ? new Date(b.cancelled_at) : null,
    })),
  };

  checkSnapshotInvariants(snapshot, options);
}
