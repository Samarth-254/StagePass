import bcrypt from 'bcryptjs';
import http from 'node:http';
import jwt from 'jsonwebtoken';
import { createApp } from '../../src/app';
import { createDb } from '../../src/config/db';
import { env } from '../../src/config/env';
import { createContainer } from '../../src/container';
import { FakeClock } from '../helpers/FakeClock';
import { resetDb } from '../helpers/dbTestHelpers';
import { assertCleanHttpResponse, assertDbInvariants } from '../helpers/invariants';
import {
  computeScenarioMetrics,
  StressScenarioMetrics,
  timedFetch,
  TimedFetchResult,
  writeStressMetricsReport,
} from '../helpers/stressMetrics';

jest.setTimeout(180000);

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe('Concurrency & Stress Suite', () => {
  const db = createDb(env.DATABASE_URL);
  const clock = new FakeClock(new Date('2026-12-12T10:00:00.000Z'));
  const container = createContainer(db, clock);
  const app = createApp(container);

  let server: http.Server;
  let baseUrl = '';
  const precomputedHash = bcrypt.hashSync('Password123!', 4);
  const recordedMetrics: StressScenarioMetrics[] = [];

  beforeAll(async () => {
    await new Promise<void>((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const addr = server.address();
        if (addr && typeof addr === 'object') {
          baseUrl = `http://127.0.0.1:${addr.port}`;
        }
        resolve();
      });
    });
  });

  afterAll(async () => {
    writeStressMetricsReport(recordedMetrics);
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
    await db.destroy();
  });

  beforeEach(async () => {
    clock.setNow(new Date('2026-12-12T10:00:00.000Z'));
    await resetDb(db);
  });

  async function seedUsers(count: number): Promise<Array<{ id: string; token: string }>> {
    const rows = Array.from({ length: count }, (_, i) => ({
      name: `Stress User ${i + 1}`,
      email: `stress-user-${i + 1}@example.com`,
      password_hash: precomputedHash,
      role: 'user',
    }));
    const inserted = await db('users').insert(rows).returning(['id', 'role']);
    return inserted.map((u) => ({
      id: u.id as string,
      token: jwt.sign({ sub: u.id, role: u.role }, env.JWT_SECRET, { expiresIn: '1h' }),
    }));
  }

  async function seedAdmin(): Promise<{ id: string; token: string }> {
    const [admin] = await db('users')
      .insert({
        name: 'Stress Admin',
        email: 'stress-admin@example.com',
        password_hash: precomputedHash,
        role: 'admin',
      })
      .returning(['id', 'role']);
    return {
      id: admin.id as string,
      token: jwt.sign({ sub: admin.id, role: admin.role }, env.JWT_SECRET, { expiresIn: '1h' }),
    };
  }

  async function seedEvent(
    code: string,
    seats: number,
    price = 500,
    dateTime = new Date('2027-01-15T18:00:00.000Z'),
  ): Promise<string> {
    const [ev] = await db('events')
      .insert({
        event_code: code,
        name: `Event ${code}`,
        venue: 'Mumbai Arena',
        category: 'concert',
        date_time: dateTime,
        ticket_price: price.toFixed(2),
        total_seats: seats,
        seats_available: seats,
      })
      .returning('id');
    return ev.id as string;
  }

  function assertAllClean(results: TimedFetchResult[]): void {
    for (const r of results) {
      assertCleanHttpResponse(r);
    }
  }

  it('1. 100 distinct users book 1 ticket on a 10-seat event: 10 x 201, 90 x 409', async () => {
    const users = await seedUsers(100);
    const eventId = await seedEvent('STRESS-10', 10);

    const start = performance.now();
    const results = await Promise.all(
      users.map((u) =>
        timedFetch(`${baseUrl}/api/events/${eventId}/book`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${u.token}`,
          },
          body: JSON.stringify({ tickets: 1 }),
        }),
      ),
    );
    const wall = performance.now() - start;

    assertAllClean(results);
    expect(results.filter((r) => r.status === 201)).toHaveLength(10);
    expect(results.filter((r) => r.status === 409)).toHaveLength(90);

    await assertDbInvariants(db);
    const ev = await db('events').where({ id: eventId }).first();
    expect(Number(ev.seats_available)).toBe(0);

    recordedMetrics.push(computeScenarioMetrics('1. 100 users vs 10 seats', results, wall, true));
  });

  it('2. 100 users, 50 seats, seeded PRNG 1-3 tickets each: exact seat/booking correspondence', async () => {
    const seed = 20261213;
    const rng = mulberry32(seed);
    const users = await seedUsers(100);
    const eventId = await seedEvent('STRESS-50', 50);

    const start = performance.now();
    const results = await Promise.all(
      users.map((u) => {
        const tickets = Math.floor(rng() * 3) + 1;
        return timedFetch(`${baseUrl}/api/events/${eventId}/book`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${u.token}`,
          },
          body: JSON.stringify({ tickets }),
        });
      }),
    );
    const wall = performance.now() - start;

    assertAllClean(results);
    const createdIds = results
      .filter((r) => r.status === 201)
      .map((r) => (r.bodyJson as { booking: { id: string } }).booking.id);
    const dbBookings = await db('bookings').where({ event_id: eventId, status: 'confirmed' });
    expect(dbBookings).toHaveLength(createdIds.length);
    expect(new Set(dbBookings.map((b) => b.id)).size).toBe(createdIds.length);

    await assertDbInvariants(db);
    recordedMetrics.push(
      computeScenarioMetrics('2. 100 users random 1-3 tickets vs 50 seats', results, wall, true, seed),
    );
  });

  it('3. ONE user fires 50 parallel bookings on a 20-seat event', async () => {
    const [user] = await seedUsers(1);
    const eventId = await seedEvent('STRESS-ONE', 20);

    const start = performance.now();
    const results = await Promise.all(
      Array.from({ length: 50 }, () =>
        timedFetch(`${baseUrl}/api/events/${eventId}/book`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${user.token}`,
          },
          body: JSON.stringify({ tickets: 1 }),
        }),
      ),
    );
    const wall = performance.now() - start;

    assertAllClean(results);
    expect(results.filter((r) => r.status === 201)).toHaveLength(20);
    expect(results.filter((r) => r.status === 409)).toHaveLength(30);

    await assertDbInvariants(db);
    recordedMetrics.push(computeScenarioMetrics('3. 1 user 50 parallel vs 20 seats', results, wall, true));
  });

  it('4. Last seat: 100 users compete for 1 final seat', async () => {
    const users = await seedUsers(100);
    const eventId = await seedEvent('STRESS-LAST', 1);

    const start = performance.now();
    const results = await Promise.all(
      users.map((u) =>
        timedFetch(`${baseUrl}/api/events/${eventId}/book`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${u.token}`,
          },
          body: JSON.stringify({ tickets: 1 }),
        }),
      ),
    );
    const wall = performance.now() - start;

    assertAllClean(results);
    expect(results.filter((r) => r.status === 201)).toHaveLength(1);
    expect(results.filter((r) => r.status === 409)).toHaveLength(99);

    await assertDbInvariants(db);
    recordedMetrics.push(computeScenarioMetrics('4. 100 users compete for 1 seat', results, wall, true));
  });

  it('5. 30 parallel cancels of the SAME booking: 1 x 200, 29 x 409 ALREADY_CANCELLED', async () => {
    const [user] = await seedUsers(1);
    const eventId = await seedEvent('STRESS-CANC', 10);

    const bookRes = await timedFetch(`${baseUrl}/api/events/${eventId}/book`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${user.token}` },
      body: JSON.stringify({ tickets: 4 }),
    });
    expect(bookRes.status).toBe(201);
    const bookingId = (bookRes.bodyJson as { booking: { id: string } }).booking.id;

    const start = performance.now();
    const results = await Promise.all(
      Array.from({ length: 30 }, () =>
        timedFetch(`${baseUrl}/api/bookings/${bookingId}/cancel`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${user.token}` },
        }),
      ),
    );
    const wall = performance.now() - start;

    assertAllClean(results);
    expect(results.filter((r) => r.status === 200)).toHaveLength(1);
    expect(results.filter((r) => r.status === 409)).toHaveLength(29);

    const ev = await db('events').where({ id: eventId }).first();
    expect(Number(ev.seats_available)).toBe(10);
    await assertDbInvariants(db);
    recordedMetrics.push(computeScenarioMetrics('5. 30 parallel cancels same booking', results, wall, true));
  });

  it('6. Book/cancel churn: 40 users book -> cancel -> book again concurrently', async () => {
    const users = await seedUsers(40);
    const eventId = await seedEvent('STRESS-CHURN', 15);
    const allResults: TimedFetchResult[] = [];

    const start = performance.now();
    await Promise.all(
      users.map(async (u) => {
        const b1 = await timedFetch(`${baseUrl}/api/events/${eventId}/book`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${u.token}` },
          body: JSON.stringify({ tickets: 1 }),
        });
        allResults.push(b1);
        if (b1.status === 201) {
          const id = (b1.bodyJson as { booking: { id: string } }).booking.id;
          const c = await timedFetch(`${baseUrl}/api/bookings/${id}/cancel`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${u.token}` },
          });
          allResults.push(c);
          const b2 = await timedFetch(`${baseUrl}/api/events/${eventId}/book`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${u.token}` },
            body: JSON.stringify({ tickets: 1 }),
          });
          allResults.push(b2);
        }
      }),
    );
    const wall = performance.now() - start;

    assertAllClean(allResults);
    await assertDbInvariants(db);
    recordedMetrics.push(computeScenarioMetrics('6. 40 users book-cancel-book churn', allResults, wall, true));
  });

  it('7. 50 parallel add-seats of 10 each increases total and available by 500', async () => {
    const admin = await seedAdmin();
    const eventId = await seedEvent('STRESS-SEATS', 20);

    const start = performance.now();
    const results = await Promise.all(
      Array.from({ length: 50 }, () =>
        timedFetch(`${baseUrl}/api/events/${eventId}/add-seats`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${admin.token}` },
          body: JSON.stringify({ seats: 10 }),
        }),
      ),
    );
    const wall = performance.now() - start;

    assertAllClean(results);
    expect(results.filter((r) => r.status === 200)).toHaveLength(50);

    const ev = await db('events').where({ id: eventId }).first();
    expect(Number(ev.total_seats)).toBe(520);
    expect(Number(ev.seats_available)).toBe(520);
    await assertDbInvariants(db);
    recordedMetrics.push(computeScenarioMetrics('7. 50 parallel add-seats (+10 each)', results, wall, true));
  });

  it('8. Book vs delete race: no confirmed booking remains for deleted event', async () => {
    const admin = await seedAdmin();
    const users = await seedUsers(50);
    const eventId = await seedEvent('STRESS-DEL', 50);

    const start = performance.now();
    const results = await Promise.all([
      ...users.map((u) =>
        timedFetch(`${baseUrl}/api/events/${eventId}/book`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${u.token}` },
          body: JSON.stringify({ tickets: 1 }),
        }),
      ),
      timedFetch(`${baseUrl}/api/events/${eventId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${admin.token}` },
      }),
    ]);
    const wall = performance.now() - start;

    assertAllClean(results);
    const confirmedLeft = await db('bookings')
      .where({ event_id: eventId, status: 'confirmed' })
      .count<{ count: string }[]>('* as count');
    expect(Number(confirmedLeft[0].count)).toBe(0);

    await assertDbInvariants(db);
    recordedMetrics.push(computeScenarioMetrics('8. 50 bookings vs delete race', results, wall, true));
  });

  it('9. Book vs update-price race: every booking price matches a valid price snapshot', async () => {
    const admin = await seedAdmin();
    const users = await seedUsers(30);
    const eventId = await seedEvent('STRESS-PRICE', 50, 500);
    const validPrices = new Set([500, 750, 900]);

    const start = performance.now();
    const results = await Promise.all([
      ...users.map((u, idx) =>
        timedFetch(`${baseUrl}/api/events/${eventId}/book`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${u.token}` },
          body: JSON.stringify({ tickets: (idx % 2) + 1 }),
        }),
      ),
      timedFetch(`${baseUrl}/api/events/${eventId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${admin.token}` },
        body: JSON.stringify({ ticketPrice: 750 }),
      }),
      timedFetch(`${baseUrl}/api/events/${eventId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${admin.token}` },
        body: JSON.stringify({ ticketPrice: 900 }),
      }),
    ]);
    const wall = performance.now() - start;

    assertAllClean(results);
    const bookings = await db('bookings').where({ event_id: eventId });
    for (const b of bookings) {
      const unitPrice = Number(b.total_price) / Number(b.tickets);
      expect(validPrices.has(unitPrice)).toBe(true);
    }

    await assertDbInvariants(db, { checkPrice: false });
    recordedMetrics.push(computeScenarioMetrics('9. 30 bookings vs price updates', results, wall, true));
  });

  it('10. 20 parallel POST /events with SAME event code (varied casing/whitespace): 1 x 201, 19 x 409', async () => {
    const admin = await seedAdmin();
    const variants = ['RACE-CODE-1', ' race-code-1 ', 'Race-Code-1'];

    const start = performance.now();
    const results = await Promise.all(
      Array.from({ length: 20 }, (_, i) =>
        timedFetch(`${baseUrl}/api/events`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${admin.token}` },
          body: JSON.stringify({
            eventCode: variants[i % variants.length],
            name: `Race Event ${i}`,
            venue: 'Delhi',
            category: 'conference',
            dateTime: '2027-03-01T10:00:00Z',
            ticketPrice: 100,
            totalSeats: 50,
          }),
        }),
      ),
    );
    const wall = performance.now() - start;

    assertAllClean(results);
    expect(results.filter((r) => r.status === 201)).toHaveLength(1);
    expect(results.filter((r) => r.status === 409)).toHaveLength(19);

    await assertDbInvariants(db);
    recordedMetrics.push(computeScenarioMetrics('10. 20 parallel duplicate eventCode', results, wall, true));
  });

  it('11. 20 parallel registrations with SAME email (varied casing): 1 x 201, 19 x 409', async () => {
    const variants = ['dup-race@example.com', 'DUP-RACE@Example.COM', '  Dup-Race@example.com  '];

    const start = performance.now();
    const results = await Promise.all(
      Array.from({ length: 20 }, (_, i) =>
        timedFetch(`${baseUrl}/api/auth/register`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: 'Race User',
            email: variants[i % variants.length],
            password: 'Password123!',
          }),
        }),
      ),
    );
    const wall = performance.now() - start;

    assertAllClean(results);
    expect(results.filter((r) => r.status === 201)).toHaveLength(1);
    expect(results.filter((r) => r.status === 409)).toHaveLength(19);

    await assertDbInvariants(db);
    recordedMetrics.push(computeScenarioMetrics('11. 20 parallel duplicate email register', results, wall, true));
  });

  it('12. Mixed storm: bookings + cancels + add-seats + searches + list reads concurrently', async () => {
    const admin = await seedAdmin();
    const users = await seedUsers(30);
    const ev1 = await seedEvent('STORM-1', 25, 400);
    const ev2 = await seedEvent('STORM-2', 25, 600);
    const allResults: TimedFetchResult[] = [];

    const start = performance.now();
    const tasks: Array<Promise<void>> = [];

    for (let i = 0; i < users.length; i++) {
      const u = users[i];
      const evId = i % 2 === 0 ? ev1 : ev2;
      tasks.push(
        (async () => {
          const b = await timedFetch(`${baseUrl}/api/events/${evId}/book`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${u.token}` },
            body: JSON.stringify({ tickets: 1 }),
          });
          allResults.push(b);
          if (b.status === 201 && i % 3 === 0) {
            const bid = (b.bodyJson as { booking: { id: string } }).booking.id;
            allResults.push(
              await timedFetch(`${baseUrl}/api/bookings/${bid}/cancel`, {
                method: 'POST',
                headers: { Authorization: `Bearer ${u.token}` },
              }),
            );
          }
        })(),
      );
      tasks.push(
        timedFetch(`${baseUrl}/api/events?limit=10`, {
          headers: { Authorization: `Bearer ${u.token}` },
        }).then((r) => {
          allResults.push(r);
        }),
      );
      tasks.push(
        timedFetch(`${baseUrl}/api/events/search?name=STORM&limit=10`, {
          headers: { Authorization: `Bearer ${u.token}` },
        }).then((r) => {
          allResults.push(r);
        }),
      );
    }

    for (let i = 0; i < 10; i++) {
      tasks.push(
        timedFetch(`${baseUrl}/api/events/${i % 2 === 0 ? ev1 : ev2}/add-seats`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${admin.token}` },
          body: JSON.stringify({ seats: 5 }),
        }).then((r) => {
          allResults.push(r);
        }),
      );
    }

    await Promise.all(tasks);
    const wall = performance.now() - start;

    assertAllClean(allResults);
    await assertDbInvariants(db);
    recordedMetrics.push(computeScenarioMetrics('12. Mixed storm (~100 concurrent ops)', allResults, wall, true));
  });

  it('13. Event-start boundary via FakeClock: 1ms before allowed, exact start time rejected 409', async () => {
    const [u1, u2] = await seedUsers(2);
    const startTime = new Date('2026-12-20T18:00:00.000Z');
    const eventId = await seedEvent('BOUNDARY-1', 10, 500, startTime);

    clock.setNow(new Date(startTime.getTime() - 1));
    const beforeRes = await timedFetch(`${baseUrl}/api/events/${eventId}/book`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${u1.token}` },
      body: JSON.stringify({ tickets: 1 }),
    });
    expect(beforeRes.status).toBe(201);

    clock.setNow(startTime);
    const atRes = await timedFetch(`${baseUrl}/api/events/${eventId}/book`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${u2.token}` },
      body: JSON.stringify({ tickets: 1 }),
    });
    expect(atRes.status).toBe(409);
    expect((atRes.bodyJson as { error: { code: string } }).error.code).toBe('EVENT_ALREADY_STARTED');

    await assertDbInvariants(db);
    recordedMetrics.push(
      computeScenarioMetrics('13. Event-start 1ms boundary', [beforeRes, atRes], beforeRes.durationMs + atRes.durationMs, true),
    );
  });

  it('14. Pagination under concurrent writes: cursor walk sees no duplicate ids and strict ordering', async () => {
    const admin = await seedAdmin();
    const [reader] = await seedUsers(1);

    const initialIds: string[] = [];
    for (let i = 0; i < 25; i++) {
      const id = await seedEvent(
        `PAGE-${String(i + 1).padStart(2, '0')}`,
        20,
        200,
        new Date(Date.UTC(2027, 4, 1, 10, i, 0)),
      );
      initialIds.push(id);
    }

    const start = performance.now();
    const allResults: TimedFetchResult[] = [];
    const seenItems: Array<{ id: string; dateTime: string }> = [];

    const writerPromise = (async () => {
      for (let i = 0; i < 5; i++) {
        allResults.push(
          await timedFetch(`${baseUrl}/api/events`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${admin.token}` },
            body: JSON.stringify({
              eventCode: `CONC-ADD-${i}`,
              name: `Concurrent Add ${i}`,
              venue: 'Goa',
              category: 'concert',
              dateTime: new Date(Date.UTC(2027, 4, 2, 10, i, 0)).toISOString(),
              ticketPrice: 300,
              totalSeats: 20,
            }),
          }),
        );
        allResults.push(
          await timedFetch(`${baseUrl}/api/events/${initialIds[i]}`, {
            method: 'DELETE',
            headers: { Authorization: `Bearer ${admin.token}` },
          }),
        );
      }
    })();

    let cursor: string | null = null;
    for (let page = 0; page < 10; page++) {
      const url: string = cursor
        ? `${baseUrl}/api/events?limit=5&cursor=${encodeURIComponent(cursor)}`
        : `${baseUrl}/api/events?limit=5`;
      const res = await timedFetch(url, {
        headers: { Authorization: `Bearer ${reader.token}` },
      });
      allResults.push(res);
      expect(res.status).toBe(200);
      const body = res.bodyJson as {
        data: Array<{ id: string; dateTime: string }>;
        nextCursor: string | null;
        hasMore: boolean;
      };
      seenItems.push(...body.data);
      cursor = body.nextCursor;
      if (!body.hasMore || !cursor) break;
    }

    await writerPromise;
    const wall = performance.now() - start;

    assertAllClean(allResults);
    expect(new Set(seenItems.map((x) => x.id)).size).toBe(seenItems.length);
    for (let i = 1; i < seenItems.length; i++) {
      const prev = seenItems[i - 1];
      const curr = seenItems[i];
      const prevMs = new Date(prev.dateTime).getTime();
      const currMs = new Date(curr.dateTime).getTime();
      expect(prevMs < currMs || (prevMs === currMs && prev.id < curr.id)).toBe(true);
    }

    await assertDbInvariants(db);
    recordedMetrics.push(computeScenarioMetrics('14. Cursor walk under concurrent writes', allResults, wall, true));
  });
});
