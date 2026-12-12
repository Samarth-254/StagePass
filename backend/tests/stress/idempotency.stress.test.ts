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

jest.setTimeout(180000);

describe('Idempotency-Key Stress Suite', () => {
  const db = createDb(env.DATABASE_URL);
  const clock = new FakeClock(new Date('2026-12-12T10:00:00.000Z'));
  const container = createContainer(db, clock);
  const app = createApp(container);
  const precomputedHash = bcrypt.hashSync('Password123!', 4);

  let server: http.Server;
  let baseUrl = '';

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
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
    await db.destroy();
  });

  beforeEach(async () => {
    await resetDb(db);
  });

  it('20 parallel requests with the SAME Idempotency-Key: 1 booking row, 1 seat decrement, 1 normal + 19 replays', async () => {
    const [user] = await db('users')
      .insert({
        name: 'Idem Stress',
        email: 'idem-stress@example.com',
        password_hash: precomputedHash,
        role: 'user',
      })
      .returning(['id', 'role']);
    const token = jwt.sign({ sub: user.id, role: user.role }, env.JWT_SECRET, { expiresIn: '1h' });

    const [ev] = await db('events')
      .insert({
        event_code: 'IDEM-STRESS-1',
        name: 'Idem Stress Event',
        venue: 'Mumbai',
        category: 'concert',
        date_time: new Date('2027-03-01T18:00:00.000Z'),
        ticket_price: '500.00',
        total_seats: 20,
        seats_available: 20,
      })
      .returning('id');

    const key = 'parallel-same-key-1234';
    const responses = await Promise.all(
      Array.from({ length: 20 }, () =>
        fetch(`${baseUrl}/api/events/${ev.id}/book`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
            'Idempotency-Key': key,
          },
          body: JSON.stringify({ tickets: 3 }),
        }).then(async (r) => ({
          status: r.status,
          replayed: r.headers.get('idempotent-replay') === 'true',
          bodyText: await r.text(),
        })),
      ),
    );

    const bookingIds = new Set<string>();
    let replayCount = 0;
    for (const r of responses) {
      const json = JSON.parse(r.bodyText);
      assertCleanHttpResponse({ status: r.status, bodyText: r.bodyText, bodyJson: json });
      expect(r.status).toBe(201);
      bookingIds.add(json.booking.id);
      if (r.replayed) replayCount++;
    }

    expect(bookingIds.size).toBe(1);
    expect(replayCount).toBe(19);

    const updated = await db('events').where({ id: ev.id }).first();
    expect(Number(updated.seats_available)).toBe(17);
    await assertDbInvariants(db);
  });

  it('50 parallel requests across 10 distinct keys (5 each) creates exactly 10 bookings', async () => {
    const [user] = await db('users')
      .insert({
        name: 'Idem Stress 2',
        email: 'idem-stress2@example.com',
        password_hash: precomputedHash,
        role: 'user',
      })
      .returning(['id', 'role']);
    const token = jwt.sign({ sub: user.id, role: user.role }, env.JWT_SECRET, { expiresIn: '1h' });

    const [ev] = await db('events')
      .insert({
        event_code: 'IDEM-STRESS-2',
        name: 'Idem Stress Event 2',
        venue: 'Delhi',
        category: 'concert',
        date_time: new Date('2027-03-02T18:00:00.000Z'),
        ticket_price: '200.00',
        total_seats: 50,
        seats_available: 50,
      })
      .returning('id');

    const responses = await Promise.all(
      Array.from({ length: 50 }, (_, i) => {
        const key = `batch-key-${i % 10}-12345`;
        return fetch(`${baseUrl}/api/events/${ev.id}/book`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
            'Idempotency-Key': key,
          },
          body: JSON.stringify({ tickets: 1 }),
        }).then(async (r) => ({
          status: r.status,
          bodyText: await r.text(),
        }));
      }),
    );

    for (const r of responses) {
      expect(r.status).toBe(201);
    }

    const dbCount = await db('bookings')
      .where({ event_id: ev.id })
      .count<{ count: string }[]>('* as count');
    expect(Number(dbCount[0].count)).toBe(10);
    await assertDbInvariants(db);
  });
});
