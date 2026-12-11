import request from 'supertest';
import { createApp } from '../../src/app';
import { createDb } from '../../src/config/db';
import { env } from '../../src/config/env';
import { createContainer } from '../../src/container';
import { UserModel } from '../../src/models/user.model';
import { seedAdmin } from '../../src/seeds/seedAdmin';
import { FakeClock } from '../helpers/FakeClock';
import { resetDb } from '../helpers/dbTestHelpers';

describe('Bookings endpoints (/api/events/:id/book & /api/bookings)', () => {
  const db = createDb(env.DATABASE_URL);
  const clock = new FakeClock(new Date('2026-06-01T12:00:00.000Z'));
  const container = createContainer(db, clock);
  const app = createApp(container);
  const userModel = new UserModel(db);

  let adminToken: string;
  let userToken: string;
  let otherUserToken: string;

  async function createEvent(overrides: Partial<Record<string, unknown>> = {}) {
    const res = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'EVT-1',
        name: 'Summer Concert',
        venue: 'City Hall',
        category: 'concert',
        dateTime: '2026-07-01T18:00:00.000Z',
        ticketPrice: 50,
        totalSeats: 10,
        ...overrides,
      });
    expect(res.status).toBe(201);
    return res.body.event as { id: string; seatsAvailable: number; totalSeats: number };
  }

  beforeEach(async () => {
    clock.setNow(new Date('2026-06-01T12:00:00.000Z'));
    await resetDb(db);

    await seedAdmin(userModel, {
      name: 'Admin',
      email: 'admin@example.com',
      password: 'admin-password-123',
      bcryptSaltRounds: 4,
    });
    const adminLogin = await request(app).post('/api/auth/login').send({
      email: 'admin@example.com',
      password: 'admin-password-123',
    });
    adminToken = adminLogin.body.token;

    await request(app).post('/api/auth/register').send({
      name: 'User One',
      email: 'user1@example.com',
      password: 'user-password-123',
    });
    const user1Login = await request(app).post('/api/auth/login').send({
      email: 'user1@example.com',
      password: 'user-password-123',
    });
    userToken = user1Login.body.token;

    await request(app).post('/api/auth/register').send({
      name: 'User Two',
      email: 'user2@example.com',
      password: 'user-password-123',
    });
    const user2Login = await request(app).post('/api/auth/login').send({
      email: 'user2@example.com',
      password: 'user-password-123',
    });
    otherUserToken = user2Login.body.token;
  });

  afterAll(async () => {
    await db.destroy();
  });

  it('CONCURRENCY: allows exactly 10 of 30 parallel 1-ticket bookings and leaves 0 seats', async () => {
    const event = await createEvent({ totalSeats: 10 });

    const requests = Array.from({ length: 30 }, (_, idx) =>
      request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${idx % 2 === 0 ? userToken : otherUserToken}`)
        .send({ tickets: 1 }),
    );

    const responses = await Promise.all(requests);
    const successes = responses.filter((r) => r.status === 201);
    const failures = responses.filter((r) => r.status === 409);

    expect(successes).toHaveLength(10);
    expect(failures).toHaveLength(20);
    for (const fail of failures) {
      expect(fail.body.error.code).toBe('INSUFFICIENT_SEATS');
    }

    const eventRes = await request(app)
      .get(`/api/events/${event.id}`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(eventRes.status).toBe(200);
    expect(eventRes.body.event.seatsAvailable).toBe(0);
  });

  it('CONCURRENCY: double-cancel returns seats exactly once', async () => {
    const event = await createEvent({ totalSeats: 10 });

    const bookRes = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 4 });
    expect(bookRes.status).toBe(201);
    const bookingId = bookRes.body.booking.id;

    const [c1, c2] = await Promise.all([
      request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${userToken}`),
      request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${userToken}`),
    ]);

    const statuses = [c1.status, c2.status].sort();
    expect(statuses).toEqual([200, 409]);

    const eventRes = await request(app)
      .get(`/api/events/${event.id}`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(eventRes.body.event.seatsAvailable).toBe(10);
  });

  it('rejects invalid tickets, insufficient seats, and started events without changing seatsAvailable', async () => {
    const event = await createEvent({ totalSeats: 5 });

    const invalidBodies = [
      { tickets: 0 },
      { tickets: -2 },
      { tickets: 1.5 },
      { tickets: '2' },
      { tickets: null },
      {},
      { tickets: 100001 },
    ];

    for (const body of invalidBodies) {
      const res = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send(body);
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    }

    const tooMany = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 6 });
    expect(tooMany.status).toBe(409);
    expect(tooMany.body.error.code).toBe('INSUFFICIENT_SEATS');

    clock.setNow(new Date('2026-07-01T18:00:00.000Z'));
    const started = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 1 });
    expect(started.status).toBe(409);
    expect(started.body.error.code).toBe('EVENT_ALREADY_STARTED');

    const eventRes = await request(app)
      .get(`/api/events/${event.id}`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(eventRes.body.event.seatsAvailable).toBe(5);
  });

  it('snapshots ticketPrice on booking even after admin updates event ticketPrice', async () => {
    const event = await createEvent({ ticketPrice: 50, totalSeats: 10 });

    const bookRes = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 2 });
    expect(bookRes.status).toBe(201);
    expect(bookRes.body.booking.totalPrice).toBe(100);

    const updateRes = await request(app)
      .put(`/api/events/${event.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ ticketPrice: 125 });
    expect(updateRes.status).toBe(200);

    const myBookings = await request(app)
      .get('/api/bookings/me')
      .set('Authorization', `Bearer ${userToken}`);
    expect(myBookings.status).toBe(200);
    expect(myBookings.body.data).toHaveLength(1);
    expect(myBookings.body.data[0].totalPrice).toBe(100);
  });

  it('enforces cancellation ownership (even against admins), double-cancel, and start-time cutoff', async () => {
    const event = await createEvent({ totalSeats: 10 });
    const bookRes = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 3 });
    const bookingId = bookRes.body.booking.id;

    const otherUserCancel = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${otherUserToken}`);
    expect(otherUserCancel.status).toBe(404);
    expect(otherUserCancel.body.error.code).toBe('BOOKING_NOT_FOUND');

    const adminCancel = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminCancel.status).toBe(404);
    expect(adminCancel.body.error.code).toBe('BOOKING_NOT_FOUND');

    const cancelOk = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(cancelOk.status).toBe(200);
    expect(cancelOk.body.booking.status).toBe('cancelled');

    const cancelTwice = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(cancelTwice.status).toBe(409);
    expect(cancelTwice.body.error.code).toBe('ALREADY_CANCELLED');

    const book2 = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 2 });
    clock.setNow(new Date('2026-07-01T18:00:00.000Z'));

    const cancelAfterStart = await request(app)
      .post(`/api/bookings/${book2.body.booking.id}/cancel`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(cancelAfterStart.status).toBe(409);
    expect(cancelAfterStart.body.error.code).toBe('EVENT_ALREADY_STARTED');
  });

  it('deleting an event cancels its confirmed bookings and reflects in /api/bookings/me', async () => {
    const event = await createEvent({ totalSeats: 10 });
    await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 2 });

    const delRes = await request(app)
      .delete(`/api/events/${event.id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(delRes.status).toBe(204);

    const myBookings = await request(app)
      .get('/api/bookings/me')
      .set('Authorization', `Bearer ${userToken}`);
    expect(myBookings.status).toBe(200);
    expect(myBookings.body.data).toHaveLength(1);
    expect(myBookings.body.data[0].status).toBe('cancelled');
    expect(myBookings.body.data[0].canCancel).toBe(false);
  });

  it('allows booking more than original capacity after add-seats', async () => {
    const event = await createEvent({ totalSeats: 5 });

    const addRes = await request(app)
      .post(`/api/events/${event.id}/add-seats`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ seats: 10 });
    expect(addRes.status).toBe(200);

    const bookRes = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 12 });
    expect(bookRes.status).toBe(201);

    const eventRes = await request(app)
      .get(`/api/events/${event.id}`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(eventRes.body.event.seatsAvailable).toBe(3);
  });
});
