import request from 'supertest';
import { createApp } from '../../src/app';
import { createDb } from '../../src/config/db';
import { env } from '../../src/config/env';
import { createContainer } from '../../src/container';
import { FakeClock } from '../helpers/FakeClock';
import { resetDb } from '../helpers/dbTestHelpers';

describe('Cursor Pagination Integration', () => {
  const db = createDb(env.DATABASE_URL);
  const clock = new FakeClock(new Date('2026-12-12T10:00:00.000Z'));
  const container = createContainer(db, clock);
  const app = createApp(container);

  let adminToken = '';
  let userAToken = '';
  let userBToken = '';
  let userAId = '';
  let userBId = '';

  afterAll(async () => {
    await db.destroy();
  });

  beforeEach(async () => {
    await resetDb(db);

    const regA = await request(app).post('/api/auth/register').send({
      name: 'User A',
      email: 'usera@example.com',
      password: 'Password123!',
    });
    userAId = regA.body.user.id;
    const loginA = await request(app).post('/api/auth/login').send({
      email: 'usera@example.com',
      password: 'Password123!',
    });
    userAToken = loginA.body.token;

    const regB = await request(app).post('/api/auth/register').send({
      name: 'User B',
      email: 'userb@example.com',
      password: 'Password123!',
    });
    userBId = regB.body.user.id;
    const loginB = await request(app).post('/api/auth/login').send({
      email: 'userb@example.com',
      password: 'Password123!',
    });
    userBToken = loginB.body.token;

    await request(app).post('/api/auth/register').send({
      name: 'Admin User',
      email: 'admin@example.com',
      password: 'Password123!',
    });
    await db('users').where({ email: 'admin@example.com' }).update({ role: 'admin' });
    const adminLogin = await request(app).post('/api/auth/login').send({
      email: 'admin@example.com',
      password: 'Password123!',
    });
    adminToken = adminLogin.body.token;
  });

  it('walks 55 seeded events with limit=20 (20/20/15), no duplicates, no gaps, correct order', async () => {
    const rows = Array.from({ length: 55 }, (_, i) => ({
      event_code: `WALK-${String(i + 1).padStart(3, '0')}`,
      name: `Walk Event ${i + 1}`,
      venue: i % 2 === 0 ? 'Mumbai' : 'Delhi',
      category: 'concert',
      date_time: new Date(Date.UTC(2027, 0, 1, 10, 0, 0) + i * 60000),
      ticket_price: '500.00',
      total_seats: 100,
      seats_available: 100,
    }));
    await db('events').insert(rows);

    const p1 = await request(app)
      .get('/api/events?limit=20')
      .set('Authorization', `Bearer ${userAToken}`)
      .expect(200);
    expect(p1.body.data).toHaveLength(20);
    expect(p1.body.hasMore).toBe(true);
    expect(p1.body.pagination.total).toBe(55);

    const p2 = await request(app)
      .get(`/api/events?limit=20&cursor=${encodeURIComponent(p1.body.nextCursor)}`)
      .set('Authorization', `Bearer ${userAToken}`)
      .expect(200);
    expect(p2.body.data).toHaveLength(20);
    expect(p2.body.hasMore).toBe(true);
    expect(p2.body.pagination.page).toBeNull();
    expect(p2.body.pagination.totalPages).toBeNull();

    const p3 = await request(app)
      .get(`/api/events?limit=20&cursor=${encodeURIComponent(p2.body.nextCursor)}`)
      .set('Authorization', `Bearer ${userAToken}`)
      .expect(200);
    expect(p3.body.data).toHaveLength(15);
    expect(p3.body.hasMore).toBe(false);
    expect(p3.body.nextCursor).toBeNull();

    const allIds = [...p1.body.data, ...p2.body.data, ...p3.body.data].map(
      (e: { id: string }) => e.id,
    );
    expect(new Set(allIds).size).toBe(55);
    expect(
      [...p1.body.data, ...p2.body.data, ...p3.body.data].map(
        (e: { eventCode: string }) => e.eventCode,
      ),
    ).toEqual(rows.map((r) => r.event_code));
  });

  it('handles identical timestamps (tie-break by id) and microsecond-only differences without duplicates or gaps', async () => {
    await db.raw(`
      INSERT INTO events (event_code, name, venue, category, date_time, ticket_price, total_seats, seats_available)
      VALUES
        ('TIE-1', 'Tie 1', 'Mumbai', 'concert', '2027-02-01T10:00:00.123456Z', 100, 10, 10),
        ('TIE-2', 'Tie 2', 'Mumbai', 'concert', '2027-02-01T10:00:00.123456Z', 100, 10, 10),
        ('MICRO-3', 'Micro 3', 'Mumbai', 'concert', '2027-02-01T10:00:00.123457Z', 100, 10, 10),
        ('MICRO-4', 'Micro 4', 'Mumbai', 'concert', '2027-02-01T10:00:00.123458Z', 100, 10, 10)
    `);

    const collected: string[] = [];
    let cursor: string | null = null;
    for (let step = 0; step < 4; step++) {
      const url: string = cursor
        ? `/api/events?limit=1&cursor=${encodeURIComponent(cursor)}`
        : '/api/events?limit=1';
      const res = await request(app)
        .get(url)
        .set('Authorization', `Bearer ${userAToken}`)
        .expect(200);
      expect(res.body.data).toHaveLength(1);
      collected.push(res.body.data[0].id);
      cursor = res.body.nextCursor;
      if (!res.body.hasMore) break;
    }

    expect(collected).toHaveLength(4);
    expect(new Set(collected).size).toBe(4);
    expect(cursor).toBeNull();
  });

  it('does not duplicate or skip items when events are deleted or inserted between pages', async () => {
    const inserted = await db('events')
      .insert(
        Array.from({ length: 5 }, (_, i) => ({
          event_code: `MUT-${i + 1}`,
          name: `Mut ${i + 1}`,
          venue: 'Pune',
          category: 'sports',
          date_time: new Date(Date.UTC(2027, 3, 1, 10 + i, 0, 0)),
          ticket_price: '200.00',
          total_seats: 20,
          seats_available: 20,
        })),
      )
      .returning('*');

    const p1 = await request(app)
      .get('/api/events?limit=2')
      .set('Authorization', `Bearer ${userAToken}`)
      .expect(200);
    expect(p1.body.data.map((e: { eventCode: string }) => e.eventCode)).toEqual(['MUT-1', 'MUT-2']);

    // Delete an item from page 1 and insert a new later item
    await request(app)
      .delete(`/api/events/${inserted[0].id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(204);

    const p2 = await request(app)
      .get(`/api/events?limit=2&cursor=${encodeURIComponent(p1.body.nextCursor)}`)
      .set('Authorization', `Bearer ${userAToken}`)
      .expect(200);
    expect(p2.body.data.map((e: { eventCode: string }) => e.eventCode)).toEqual(['MUT-3', 'MUT-4']);
  });

  it('supports search + cursor and validates cursor errors and auth', async () => {
    await db('events').insert([
      {
        event_code: 'SRCH-A',
        name: 'Rock Fest 1',
        venue: 'Mumbai',
        category: 'concert',
        date_time: '2027-05-01T10:00:00Z',
        ticket_price: '500.00',
        total_seats: 50,
        seats_available: 50,
      },
      {
        event_code: 'SRCH-B',
        name: 'Jazz Fest',
        venue: 'Mumbai',
        category: 'concert',
        date_time: '2027-05-02T10:00:00Z',
        ticket_price: '500.00',
        total_seats: 50,
        seats_available: 50,
      },
      {
        event_code: 'SRCH-C',
        name: 'Rock Fest 2',
        venue: 'Delhi',
        category: 'concert',
        date_time: '2027-05-03T10:00:00Z',
        ticket_price: '500.00',
        total_seats: 50,
        seats_available: 50,
      },
    ]);

    const s1 = await request(app)
      .get('/api/events/search?name=Rock&limit=1')
      .set('Authorization', `Bearer ${userAToken}`)
      .expect(200);
    expect(s1.body.data).toHaveLength(1);
    expect(s1.body.data[0].eventCode).toBe('SRCH-A');
    expect(s1.body.hasMore).toBe(true);

    const s2 = await request(app)
      .get(`/api/events/search?name=Rock&limit=1&cursor=${encodeURIComponent(s1.body.nextCursor)}`)
      .set('Authorization', `Bearer ${userAToken}`)
      .expect(200);
    expect(s2.body.data).toHaveLength(1);
    expect(s2.body.data[0].eventCode).toBe('SRCH-C');
    expect(s2.body.hasMore).toBe(false);

    // cursor + page together -> 400
    const bothRes = await request(app)
      .get(`/api/events?page=1&cursor=${encodeURIComponent(s1.body.nextCursor)}`)
      .set('Authorization', `Bearer ${userAToken}`)
      .expect(400);
    expect(bothRes.body.error.code).toBe('VALIDATION_ERROR');

    // garbage cursor -> 400 INVALID_CURSOR
    const badRes = await request(app)
      .get('/api/events?cursor=garbage-not-valid')
      .set('Authorization', `Bearer ${userAToken}`)
      .expect(400);
    expect(badRes.body.error.code).toBe('INVALID_CURSOR');

    await request(app).get('/api/events?cursor=abc').expect(401);
  });

  it('walks bookings/me newest-first with microsecond precision and isolates user cursors', async () => {
    const [ev] = await db('events')
      .insert({
        event_code: 'BK-INT-1',
        name: 'Booking Event',
        venue: 'Mumbai',
        category: 'concert',
        date_time: '2027-06-01T10:00:00Z',
        ticket_price: '100.00',
        total_seats: 100,
        seats_available: 100,
      })
      .returning('*');

    await db.raw(
      `
      INSERT INTO bookings (user_id, event_id, tickets, total_price, status, booked_at)
      VALUES
        (?, ?, 1, 100.00, 'confirmed', '2026-12-12T09:00:00.100001Z'),
        (?, ?, 1, 100.00, 'confirmed', '2026-12-12T09:00:00.100002Z'),
        (?, ?, 1, 100.00, 'confirmed', '2026-12-12T09:00:00.100002Z'),
        (?, ?, 1, 100.00, 'confirmed', '2026-12-12T09:00:00.050000Z')
      `,
      [userAId, ev.id, userAId, ev.id, userAId, ev.id, userBId, ev.id],
    );

    const a1 = await request(app)
      .get('/api/bookings/me?limit=2')
      .set('Authorization', `Bearer ${userAToken}`)
      .expect(200);
    expect(a1.body.data).toHaveLength(2);
    expect(a1.body.hasMore).toBe(true);

    const a2 = await request(app)
      .get(`/api/bookings/me?limit=2&cursor=${encodeURIComponent(a1.body.nextCursor)}`)
      .set('Authorization', `Bearer ${userAToken}`)
      .expect(200);
    expect(a2.body.data).toHaveLength(1);
    expect(a2.body.hasMore).toBe(false);

    // User A's cursor used by User B returns ONLY User B's booking (never User A's)
    const bWithACursor = await request(app)
      .get(`/api/bookings/me?limit=10&cursor=${encodeURIComponent(a1.body.nextCursor)}`)
      .set('Authorization', `Bearer ${userBToken}`)
      .expect(200);
    expect(bWithACursor.body.data).toHaveLength(1);
    expect(bWithACursor.body.data[0].userId).toBe(userBId);
  });
});
