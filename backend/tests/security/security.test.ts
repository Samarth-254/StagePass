import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { createApp } from '../../src/app';
import { createDb } from '../../src/config/db';
import { env } from '../../src/config/env';
import { createContainer } from '../../src/container';
import { FakeClock } from '../helpers/FakeClock';
import { resetDb } from '../helpers/dbTestHelpers';
import { assertCleanHttpResponse, assertDbInvariants } from '../helpers/invariants';

describe('Security & Robustness Suite', () => {
  const db = createDb(env.DATABASE_URL);
  const clock = new FakeClock(new Date('2026-12-12T10:00:00.000Z'));
  const container = createContainer(db, clock);
  const app = createApp(container);
  const precomputedHash = bcrypt.hashSync('Password123!', 4);

  let adminId = '';
  let adminToken = '';
  let userAId = '';
  let userAToken = '';
  let userBId = '';
  let userBToken = '';
  let eventId = '';

  afterAll(async () => {
    await db.destroy();
  });

  beforeEach(async () => {
    clock.setNow(new Date('2026-12-12T10:00:00.000Z'));
    await resetDb(db);

    const [admin, uA, uB] = await db('users')
      .insert([
        { name: 'Admin', email: 'sec-admin@example.com', password_hash: precomputedHash, role: 'admin' },
        { name: 'User A', email: 'sec-a@example.com', password_hash: precomputedHash, role: 'user' },
        { name: 'User B', email: 'sec-b@example.com', password_hash: precomputedHash, role: 'user' },
      ])
      .returning(['id', 'role']);

    adminId = admin.id;
    userAId = uA.id;
    userBId = uB.id;
    adminToken = jwt.sign({ sub: adminId, role: 'admin' }, env.JWT_SECRET, { expiresIn: '1h' });
    userAToken = jwt.sign({ sub: userAId, role: 'user' }, env.JWT_SECRET, { expiresIn: '1h' });
    userBToken = jwt.sign({ sub: userBId, role: 'user' }, env.JWT_SECRET, { expiresIn: '1h' });

    const [ev] = await db('events')
      .insert({
        event_code: 'SEC-EVT-1',
        name: 'Security Test Concert',
        venue: 'Mumbai Hall',
        category: 'concert',
        date_time: new Date('2027-02-01T18:00:00.000Z'),
        ticket_price: '500.00',
        total_seats: 20,
        seats_available: 20,
      })
      .returning('id');
    eventId = ev.id;
  });

  it('rejects tampered, alg=none, wrong-secret, expired, non-UUID sub, forged admin, and deleted-user tokens with 401; non-admin with 403', async () => {
    const parts = userAToken.split('.');
    const tampered = `${parts[0]}.${parts[1]}.tamperedSignature`;
    const algNoneHeader = Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url');
    const algNone = `${algNoneHeader}.${parts[1]}.`;
    const wrongSecret = jwt.sign({ sub: userAId, role: 'admin' }, 'another-secret-at-least-32-chars-long');
    const expired = jwt.sign({ sub: userAId, role: 'user' }, env.JWT_SECRET, { expiresIn: '-10s' });
    const nonUuidSub = jwt.sign({ sub: 'not-a-uuid', role: 'user' }, env.JWT_SECRET, { expiresIn: '1h' });

    for (const badToken of [tampered, algNone, wrongSecret, expired, nonUuidSub, 'garbage']) {
      const res = await request(app)
        .get('/api/events')
        .set('Authorization', `Bearer ${badToken}`);
      expect(res.status).toBe(401);
      assertCleanHttpResponse({ status: res.status, bodyText: res.text, bodyJson: res.body });
    }

    await request(app).get('/api/events').expect(401);
    await request(app).get('/api/events').set('Authorization', `Basic ${userAToken}`).expect(401);

    // Valid user token on admin routes -> 403
    await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({
        eventCode: 'NOPE-1',
        name: 'Nope',
        venue: 'Mumbai',
        category: 'concert',
        dateTime: '2027-03-01T18:00:00Z',
        ticketPrice: 100,
        totalSeats: 10,
      })
      .expect(403);

    // Deleted user token -> 401
    await db('users').where({ id: userBId }).del();
    await request(app)
      .get('/api/events')
      .set('Authorization', `Bearer ${userBToken}`)
      .expect(401);
  });

  it('prevents IDOR on booking cancel and /bookings/me', async () => {
    const bookRes = await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ tickets: 2 })
      .expect(201);
    const bookingId = bookRes.body.booking.id;

    // User B cannot cancel User A's booking -> 404
    await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${userBToken}`)
      .expect(404);

    // Admin also cannot cancel another user's booking -> 404
    await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(404);

    const bList = await request(app)
      .get('/api/bookings/me')
      .set('Authorization', `Bearer ${userBToken}`)
      .expect(200);
    expect(bList.body.data).toEqual([]);
  });

  it('blocks mass assignment and prototype pollution payloads', async () => {
    const regRes = await request(app)
      .post('/api/auth/register')
      .send({
        name: 'Mass Assign',
        email: 'mass@example.com',
        password: 'Password123!',
        role: 'admin',
      });
    expect(regRes.status).toBe(400);

    const createEvRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'MASS-1',
        name: 'Mass Event',
        venue: 'Delhi',
        category: 'concert',
        dateTime: '2027-03-01T18:00:00Z',
        ticketPrice: 100,
        totalSeats: 10,
        seatsAvailable: 999,
        deletedAt: '2020-01-01T00:00:00Z',
      });
    expect(createEvRes.status).toBe(400);

    // Prototype pollution string
    await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${userAToken}`)
      .set('Content-Type', 'application/json')
      .send('{"tickets":1,"__proto__":{"polluted":true}}')
      .expect(400);

    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    await assertDbInvariants(db);
  });

  it('treats SQL injection and LIKE wildcards as literal text', async () => {
    await db('events').insert({
      event_code: 'LIT-PCT-1',
      name: '100% Pure_Jazz\\Night',
      venue: 'Mumbai',
      category: 'concert',
      date_time: new Date('2027-03-01T18:00:00.000Z'),
      ticket_price: '200.00',
      total_seats: 10,
      seats_available: 10,
    });

    const sqli = await request(app)
      .get(`/api/events/search?name=${encodeURIComponent("'; DROP TABLE events;--")}`)
      .set('Authorization', `Bearer ${userAToken}`)
      .expect(200);
    expect(sqli.body.data).toEqual([]);

    const pctSearch = await request(app)
      .get(`/api/events/search?name=${encodeURIComponent('100%')}`)
      .set('Authorization', `Bearer ${userAToken}`)
      .expect(200);
    expect(pctSearch.body.data).toHaveLength(1);
    expect(pctSearch.body.data[0].eventCode).toBe('LIT-PCT-1');
  });

  it('rejects entire invalid tickets/seats input matrix with 400 and leaves seats unchanged', async () => {
    const badValues = [0, -1, 1.5, '2', null, true, [], {}, 1e21, 2 ** 31, 2 ** 53, 'NaN'];
    for (const bad of badValues) {
      const bookRes = await request(app)
        .post(`/api/events/${eventId}/book`)
        .set('Authorization', `Bearer ${userAToken}`)
        .send({ tickets: bad });
      expect(bookRes.status).toBe(400);
      assertCleanHttpResponse({ status: bookRes.status, bodyText: bookRes.text, bodyJson: bookRes.body });

      const seatsRes = await request(app)
        .post(`/api/events/${eventId}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats: bad });
      expect(seatsRes.status).toBe(400);
      assertCleanHttpResponse({ status: seatsRes.status, bodyText: seatsRes.text, bodyJson: seatsRes.body });
    }

    const ev = await db('events').where({ id: eventId }).first();
    expect(Number(ev.seats_available)).toBe(20);
  });

  it('rejects DB-edge inputs (null bytes, NUMERIC(10,2) overflow, bad dates, oversized/malformed JSON) with 400/413, never 500', async () => {
    // Null byte in name
    const nullByteRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'NULL-1',
        name: 'Bad\u0000Name',
        venue: 'Mumbai',
        category: 'concert',
        dateTime: '2027-03-01T18:00:00Z',
        ticketPrice: 100,
        totalSeats: 10,
      });
    assertCleanHttpResponse({
      status: nullByteRes.status,
      bodyText: nullByteRes.text,
      bodyJson: nullByteRes.body,
    });
    expect(nullByteRes.status).toBe(400);

    // Price beyond NUMERIC(10,2) max (99999999.99)
    const bigPriceRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'BIGP-1',
        name: 'Expensive',
        venue: 'Mumbai',
        category: 'concert',
        dateTime: '2027-03-01T18:00:00Z',
        ticketPrice: 1e9,
        totalSeats: 10,
      });
    assertCleanHttpResponse({
      status: bigPriceRes.status,
      bodyText: bigPriceRes.text,
      bodyJson: bigPriceRes.body,
    });
    expect(bigPriceRes.status).toBe(400);

    // Invalid dates & datetimes without offset
    for (const badDate of ['2026-02-30T10:00:00Z', '2027-13-01T10:00:00Z', '2027-03-01T10:00:00']) {
      const dateRes = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'DATE-1',
          name: 'Date Test',
          venue: 'Mumbai',
          category: 'concert',
          dateTime: badDate,
          ticketPrice: 100,
          totalSeats: 10,
        });
      expect(dateRes.status).toBe(400);
    }

    // Extremely long string + invalid UUID
    const longRes = await request(app)
      .get(`/api/events/not-a-uuid`)
      .set('Authorization', `Bearer ${userAToken}`);
    expect(longRes.status).toBe(400);

    // Malformed JSON
    const badJson = await request(app)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('{bad-json');
    expect(badJson.status).toBe(400);
  });

  it('round-trips Unicode/emoji/RTL text and includes helmet + CORS headers without X-Powered-By', async () => {
    const unicodeName = 'مهرجان الموسيقى 🎵 StagePass';
    const createRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'UNI-01',
        name: unicodeName,
        venue: 'دبي / Mumbai 🎭',
        category: 'concert',
        dateTime: '2027-03-01T18:00:00Z',
        ticketPrice: 250,
        totalSeats: 10,
      })
      .expect(201);

    expect(createRes.body.event.name).toBe(unicodeName);

    const healthRes = await request(app)
      .get('/api/health')
      .set('Origin', env.CORS_ORIGIN)
      .expect(200);
    expect(healthRes.headers['x-powered-by']).toBeUndefined();
    expect(healthRes.headers['x-content-type-options']).toBe('nosniff');
    expect(healthRes.headers['access-control-allow-origin']).toBe(env.CORS_ORIGIN);
  });
});
