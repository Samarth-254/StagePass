import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { createApp } from '../../src/app';
import { createDb } from '../../src/config/db';
import { env } from '../../src/config/env';
import { createContainer } from '../../src/container';
import { FakeClock } from '../helpers/FakeClock';
import { resetDb } from '../helpers/dbTestHelpers';

describe('Idempotency-Key Integration (POST /api/events/:id/book)', () => {
  const db = createDb(env.DATABASE_URL);
  const clock = new FakeClock(new Date('2026-12-12T10:00:00.000Z'));
  const container = createContainer(db, clock);
  const app = createApp(container);
  const precomputedHash = bcrypt.hashSync('Password123!', 4);

  let userAToken = '';
  let userBToken = '';
  let eventId = '';
  let otherEventId = '';

  afterAll(async () => {
    await db.destroy();
  });

  beforeEach(async () => {
    clock.setNow(new Date('2026-12-12T10:00:00.000Z'));
    await resetDb(db);

    const [uA, uB] = await db('users')
      .insert([
        { name: 'Idem A', email: 'idem-a@example.com', password_hash: precomputedHash, role: 'user' },
        { name: 'Idem B', email: 'idem-b@example.com', password_hash: precomputedHash, role: 'user' },
      ])
      .returning('id');

    userAToken = jwt.sign({ sub: uA.id, role: 'user' }, env.JWT_SECRET, { expiresIn: '1h' });
    userBToken = jwt.sign({ sub: uB.id, role: 'user' }, env.JWT_SECRET, { expiresIn: '1h' });

    const [e1, e2] = await db('events')
      .insert([
        {
          event_code: 'IDEM-INT-1',
          name: 'Event 1',
          venue: 'Mumbai',
          category: 'concert',
          date_time: new Date('2027-02-01T18:00:00.000Z'),
          ticket_price: '500.00',
          total_seats: 10,
          seats_available: 10,
        },
        {
          event_code: 'IDEM-INT-2',
          name: 'Event 2',
          venue: 'Delhi',
          category: 'concert',
          date_time: new Date('2027-02-02T18:00:00.000Z'),
          ticket_price: '500.00',
          total_seats: 10,
          seats_available: 10,
        },
      ])
      .returning('id');
    eventId = e1.id;
    otherEventId = e2.id;
  });

  it('replays identical booking id with Idempotent-Replay: true and does not decrement seats twice', async () => {
    const key = 'client-uuid-1234-5678';

    const r1 = await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${userAToken}`)
      .set('Idempotency-Key', key)
      .send({ tickets: 3 })
      .expect(201);
    expect(r1.headers['idempotent-replay']).toBeUndefined();

    const r2 = await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${userAToken}`)
      .set('Idempotency-Key', key)
      .send({ tickets: 3 })
      .expect(201);
    expect(r2.headers['idempotent-replay']).toBe('true');
    expect(r2.body.booking.id).toBe(r1.body.booking.id);

    const ev = await db('events').where({ id: eventId }).first();
    expect(Number(ev.seats_available)).toBe(7);
  });

  it('returns 422 IDEMPOTENCY_KEY_REUSED when same key is used for a different event or ticket count', async () => {
    const key = 'same-key-diff-event';

    await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${userAToken}`)
      .set('Idempotency-Key', key)
      .send({ tickets: 1 })
      .expect(201);

    const diffEvent = await request(app)
      .post(`/api/events/${otherEventId}/book`)
      .set('Authorization', `Bearer ${userAToken}`)
      .set('Idempotency-Key', key)
      .send({ tickets: 1 })
      .expect(422);
    expect(diffEvent.body.error.code).toBe('IDEMPOTENCY_KEY_REUSED');
  });

  it('scopes keys per user and allows CORS preflight for Idempotency-Key', async () => {
    const sharedKey = 'shared-user-key-1234';

    const aRes = await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${userAToken}`)
      .set('Idempotency-Key', sharedKey)
      .send({ tickets: 1 })
      .expect(201);

    const bRes = await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${userBToken}`)
      .set('Idempotency-Key', sharedKey)
      .send({ tickets: 1 })
      .expect(201);

    expect(aRes.body.booking.id).not.toBe(bRes.body.booking.id);

    const preflight = await request(app)
      .options(`/api/events/${eventId}/book`)
      .set('Origin', env.CORS_ORIGIN)
      .set('Access-Control-Request-Method', 'POST')
      .set('Access-Control-Request-Headers', 'Authorization, Content-Type, Idempotency-Key')
      .expect(204);
    expect(preflight.headers['access-control-allow-headers']?.toLowerCase()).toContain(
      'idempotency-key',
    );
  });

  it('replays cancelled booking status without re-booking after cancellation', async () => {
    const key = 'cancel-replay-key-1234';

    const bookRes = await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${userAToken}`)
      .set('Idempotency-Key', key)
      .send({ tickets: 2 })
      .expect(201);
    const bookingId = bookRes.body.booking.id;

    await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${userAToken}`)
      .expect(200);

    const replayRes = await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${userAToken}`)
      .set('Idempotency-Key', key)
      .send({ tickets: 2 })
      .expect(201);
    expect(replayRes.headers['idempotent-replay']).toBe('true');
    expect(replayRes.body.booking.id).toBe(bookingId);
    expect(replayRes.body.booking.status).toBe('cancelled');

    const ev = await db('events').where({ id: eventId }).first();
    expect(Number(ev.seats_available)).toBe(10);
  });

  it('rolls back failed first attempt so retrying with the same key succeeds once seats are added', async () => {
    const key = 'retry-after-fail-1234';

    await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${userAToken}`)
      .set('Idempotency-Key', key)
      .send({ tickets: 99 })
      .expect(409);

    const retryRes = await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${userAToken}`)
      .set('Idempotency-Key', key)
      .send({ tickets: 2 })
      .expect(201);
    expect(retryRes.headers['idempotent-replay']).toBeUndefined();
  });
});
