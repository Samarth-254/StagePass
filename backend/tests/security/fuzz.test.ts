import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { createApp } from '../../src/app';
import { createDb } from '../../src/config/db';
import { env } from '../../src/config/env';
import { createContainer } from '../../src/container';
import { FakeClock } from '../helpers/FakeClock';
import { resetDb } from '../helpers/dbTestHelpers';
import { assertCleanHttpResponse } from '../helpers/invariants';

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

describe('Route Fuzz Harness', () => {
  const db = createDb(env.DATABASE_URL);
  const clock = new FakeClock(new Date('2026-12-12T10:00:00.000Z'));
  const container = createContainer(db, clock);
  const app = createApp(container);
  const precomputedHash = bcrypt.hashSync('Password123!', 4);

  let adminToken = '';
  let userToken = '';
  let seedEventId = '';
  let seedBookingId = '';

  afterAll(async () => {
    await db.destroy();
  });

  beforeEach(async () => {
    clock.setNow(new Date('2026-12-12T10:00:00.000Z'));
    await resetDb(db);

    const [admin, user] = await db('users')
      .insert([
        { name: 'Fuzz Admin', email: 'fuzz-admin@example.com', password_hash: precomputedHash, role: 'admin' },
        { name: 'Fuzz User', email: 'fuzz-user@example.com', password_hash: precomputedHash, role: 'user' },
      ])
      .returning(['id', 'role']);

    adminToken = jwt.sign({ sub: admin.id, role: 'admin' }, env.JWT_SECRET, { expiresIn: '1h' });
    userToken = jwt.sign({ sub: user.id, role: 'user' }, env.JWT_SECRET, { expiresIn: '1h' });

    const [ev] = await db('events')
      .insert({
        event_code: 'FUZZ-1',
        name: 'Fuzz Event',
        venue: 'Mumbai',
        category: 'concert',
        date_time: new Date('2027-04-01T18:00:00.000Z'),
        ticket_price: '500.00',
        total_seats: 100,
        seats_available: 100,
      })
      .returning('id');
    seedEventId = ev.id;

    const [bk] = await db('bookings')
      .insert({
        user_id: user.id,
        event_id: seedEventId,
        tickets: 1,
        total_price: '500.00',
        status: 'confirmed',
        booked_at: clock.now(),
      })
      .returning('id');
    seedBookingId = bk.id;
  });

  it('fuzzes all API routes with seeded nasty payloads without any 5xx or leaked details (seed=20261213)', async () => {
    const seed = 20261213;
    const rng = mulberry32(seed);

    const nastyPayloads: unknown[] = [
      {},
      { extra: 'unexpected' },
      { name: 'a'.repeat(5000) },
      { email: 'bad\u0000@example.com', password: '123' },
      { tickets: -999999999999, eventCode: "'; DROP TABLE events;--" },
      { ticketPrice: 1e15, totalSeats: 1.5 },
      { code: 'invalid-code' },
      null,
      [],
      'string-body',
    ];

    const tokens = [null, userToken, adminToken];
    const ids = ['not-a-uuid', seedEventId, seedBookingId];

    const routes: Array<{ method: 'get' | 'post' | 'put' | 'delete' | 'patch'; path: (id: string) => string }> = [
      { method: 'get', path: () => '/api/health' },
      { method: 'post', path: () => '/api/auth/register' },
      { method: 'post', path: () => '/api/auth/login' },
      { method: 'patch', path: () => '/api/auth/profile' },
      { method: 'get', path: () => '/api/events?limit=abc&cursor=bad' },
      { method: 'get', path: () => '/api/events/search?minPrice=500&maxPrice=100' },
      { method: 'get', path: (id) => `/api/events/${id}` },
      { method: 'post', path: () => '/api/events' },
      { method: 'put', path: (id) => `/api/events/${id}` },
      { method: 'post', path: (id) => `/api/events/${id}/add-seats` },
      { method: 'post', path: (id) => `/api/events/${id}/book` },
      { method: 'get', path: () => '/api/bookings/me?page=1&cursor=abc' },
      { method: 'post', path: (id) => `/api/bookings/${id}/cancel` },
      { method: 'get', path: () => '/api/admin/analytics' },
      { method: 'get', path: () => '/api/admin/bookings?status=bogus' },
      { method: 'post', path: () => '/api/admin/bookings/check-in' },
      { method: 'get', path: () => '/api/nonexistent-route' },
    ];

    for (let iter = 0; iter < 50; iter++) {
      const route = routes[Math.floor(rng() * routes.length)];
      const token = tokens[Math.floor(rng() * tokens.length)];
      const id = ids[Math.floor(rng() * ids.length)];
      const body = nastyPayloads[Math.floor(rng() * nastyPayloads.length)];

      let req = request(app)[route.method](route.path(id));
      if (token) {
        req = req.set('Authorization', `Bearer ${token}`);
      }
      if (route.method !== 'get' && route.method !== 'delete') {
        req = req.send(body as object);
      }
      const res = await req;
      assertCleanHttpResponse({ status: res.status, bodyText: res.text, bodyJson: res.body });
    }
  });
});
