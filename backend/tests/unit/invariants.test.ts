import { checkSnapshotInvariants, InvariantSnapshot } from '../helpers/invariants';

function makeValidSnapshot(): InvariantSnapshot {
  return {
    users: [
      { id: 'u-1', email: 'alice@example.com' },
      { id: 'u-2', email: 'bob@example.com' },
    ],
    events: [
      {
        id: 'ev-1',
        eventCode: 'CON-01',
        ticketPriceCents: 50000,
        totalSeats: 10,
        seatsAvailable: 8,
        deletedAt: null,
      },
    ],
    bookings: [
      {
        id: 'bk-1',
        eventId: 'ev-1',
        tickets: 2,
        totalPriceCents: 100000,
        status: 'confirmed',
        cancelledAt: null,
      },
      {
        id: 'bk-2',
        eventId: 'ev-1',
        tickets: 3,
        totalPriceCents: 150000,
        status: 'cancelled',
        cancelledAt: new Date('2026-12-12T10:00:00.000Z'),
      },
    ],
  };
}

describe('invariants checker', () => {
  it('passes on a consistent snapshot', () => {
    expect(() => checkSnapshotInvariants(makeValidSnapshot())).not.toThrow();
  });

  it('detects seat math mismatch and negative seats', () => {
    const bad = makeValidSnapshot();
    bad.events[0].seatsAvailable = 7;
    expect(() => checkSnapshotInvariants(bad)).toThrow(/seat math/i);

    const negative = makeValidSnapshot();
    negative.events[0].seatsAvailable = -1;
    expect(() => checkSnapshotInvariants(negative)).toThrow(/out of bounds/i);
  });

  it('detects confirmed booking on a soft-deleted event', () => {
    const bad = makeValidSnapshot();
    bad.events[0].deletedAt = new Date();
    expect(() => checkSnapshotInvariants(bad)).toThrow(/soft-deleted/i);
  });

  it('detects cancelled_at state mismatch on confirmed or cancelled bookings', () => {
    const missingCancelledAt = makeValidSnapshot();
    missingCancelledAt.bookings[1].cancelledAt = null;
    expect(() => checkSnapshotInvariants(missingCancelledAt)).toThrow(/cancelled_at/i);

    const unexpectedCancelledAt = makeValidSnapshot();
    unexpectedCancelledAt.bookings[0].cancelledAt = new Date();
    expect(() => checkSnapshotInvariants(unexpectedCancelledAt)).toThrow(/cancelled_at/i);
  });

  it('detects booking total_price mismatch when price check is enabled', () => {
    const bad = makeValidSnapshot();
    bad.bookings[0].totalPriceCents = 99900;
    expect(() => checkSnapshotInvariants(bad, { checkPrice: true })).toThrow(/total_price/i);
  });

  it('detects case-insensitive duplicate eventCode and email', () => {
    const dupCode = makeValidSnapshot();
    dupCode.events.push({
      id: 'ev-2',
      eventCode: 'con-01',
      ticketPriceCents: 10000,
      totalSeats: 5,
      seatsAvailable: 5,
      deletedAt: null,
    });
    expect(() => checkSnapshotInvariants(dupCode)).toThrow(/duplicate event_code/i);

    const dupEmail = makeValidSnapshot();
    dupEmail.users.push({ id: 'u-3', email: 'ALICE@example.com' });
    expect(() => checkSnapshotInvariants(dupEmail)).toThrow(/duplicate user email/i);
  });
});
