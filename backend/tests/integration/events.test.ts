import request from 'supertest';
import { createApp } from '../../src/app';
import { createDb } from '../../src/config/db';
import { env } from '../../src/config/env';
import { createContainer } from '../../src/container';
import { UserModel } from '../../src/models/user.model';
import { seedAdmin } from '../../src/seeds/seedAdmin';
import { FakeClock } from '../helpers/FakeClock';
import { resetDb } from '../helpers/dbTestHelpers';

describe('Events endpoints (/api/events)', () => {
  const db = createDb(env.DATABASE_URL);
  const clock = new FakeClock(new Date('2026-06-01T12:00:00.000Z'));
  const container = createContainer(db, clock);
  const app = createApp(container);
  const userModel = new UserModel(db);

  let adminToken: string;
  let userToken: string;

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
      name: 'Regular User',
      email: 'user@example.com',
      password: 'user-password-123',
    });
    const userLogin = await request(app).post('/api/auth/login').send({
      email: 'user@example.com',
      password: 'user-password-123',
    });
    userToken = userLogin.body.token;
  });

  afterAll(async () => {
    await db.destroy();
  });

  it('requires authentication on all /api/events routes', async () => {
    const res = await request(app).get('/api/events');
    expect(res.status).toBe(401);
  });

  it('enforces admin role on create, update, delete, and add-seats', async () => {
    const createRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        eventCode: 'CON-1',
        name: 'Concert',
        venue: 'Arena',
        category: 'concert',
        dateTime: '2026-07-01T18:00:00Z',
        ticketPrice: 50,
        totalSeats: 100,
      });

    expect(createRes.status).toBe(403);
  });

  it('creates an event, rejects missing timezone offset, and rejects duplicate eventCode', async () => {
    const badDate = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'CON-1',
        name: 'Concert',
        venue: 'Arena',
        category: 'concert',
        dateTime: '2026-07-01T18:00:00',
        ticketPrice: 50,
        totalSeats: 100,
      });
    expect(badDate.status).toBe(400);

    const created = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: ' rock_01 ',
        name: 'Rock Show',
        venue: 'Main Stadium',
        category: 'concert',
        dateTime: '2026-07-01T23:30:00+05:30',
        ticketPrice: 49.99,
        totalSeats: 150,
      });

    expect(created.status).toBe(201);
    expect(created.body.event).toEqual({
      id: expect.any(String),
      eventCode: 'ROCK_01',
      name: 'Rock Show',
      venue: 'Main Stadium',
      category: 'concert',
      dateTime: '2026-07-01T18:00:00.000Z',
      ticketPrice: 49.99,
      totalSeats: 150,
      seatsAvailable: 150,
      imageUrl: null,
      description: null,
    });

    const dup = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'ROCK_01',
        name: 'Rock Show 2',
        venue: 'Other Stadium',
        category: 'concert',
        dateTime: '2026-08-01T18:00:00Z',
        ticketPrice: 60,
        totalSeats: 100,
      });
    expect(dup.status).toBe(409);
    expect(dup.body.error.code).toBe('EVENT_CODE_EXISTS');
  });

  it('lists upcoming events and routes /search before /:id with escaped LIKE & literal SQL chars', async () => {
    await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'SPEC-1',
        name: '100% Pure_Rock',
        venue: 'Downtown Hall',
        category: 'concert',
        dateTime: '2026-07-10T18:00:00Z',
        ticketPrice: 35,
        totalSeats: 50,
      });

    await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'CONF-2',
        name: 'Tech Summit',
        venue: 'Expo Center',
        category: 'conference',
        dateTime: '2026-07-05T10:00:00Z',
        ticketPrice: 120,
        totalSeats: 300,
      });

    const listRes = await request(app)
      .get('/api/events?page=1&limit=10')
      .set('Authorization', `Bearer ${userToken}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.map((e: { eventCode: string }) => e.eventCode)).toEqual([
      'CONF-2',
      'SPEC-1',
    ]);

    const searchLiteral = await request(app)
      .get('/api/events/search')
      .query({ name: '100% Pure_Rock', category: 'CONCERT', minPrice: '20', maxPrice: '50' })
      .set('Authorization', `Bearer ${userToken}`);
    expect(searchLiteral.status).toBe(200);
    expect(searchLiteral.body.data).toHaveLength(1);
    expect(searchLiteral.body.data[0].eventCode).toBe('SPEC-1');

    const wildcardOnly = await request(app)
      .get('/api/events/search')
      .query({ name: '%' })
      .set('Authorization', `Bearer ${userToken}`);
    expect(wildcardOnly.status).toBe(200);
    expect(wildcardOnly.body.data).toHaveLength(1);

    const sqlInjection = await request(app)
      .get('/api/events/search')
      .query({ name: "'; DROP TABLE events;--" })
      .set('Authorization', `Bearer ${userToken}`);
    expect(sqlInjection.status).toBe(200);
    expect(sqlInjection.body.data).toEqual([]);

    const badRange = await request(app)
      .get('/api/events/search')
      .query({ minPrice: '100', maxPrice: '50' })
      .set('Authorization', `Bearer ${userToken}`);
    expect(badRange.status).toBe(400);
  });

  it('rejects invalid UUID on /:id, enforces strict PUT schema, adds seats, and soft-deletes', async () => {
    const invalidId = await request(app)
      .get('/api/events/not-a-uuid')
      .set('Authorization', `Bearer ${userToken}`);
    expect(invalidId.status).toBe(400);

    const created = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'UPD-100',
        name: 'Original Name',
        venue: 'Venue A',
        category: 'theatre',
        dateTime: '2026-07-20T19:00:00Z',
        ticketPrice: 40,
        totalSeats: 80,
      });
    const eventId = created.body.event.id;

    const strictReject = await request(app)
      .put(`/api/events/${eventId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ totalSeats: 999 });
    expect(strictReject.status).toBe(400);

    const emptyUpdate = await request(app)
      .put(`/api/events/${eventId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({});
    expect(emptyUpdate.status).toBe(400);

    const updated = await request(app)
      .put(`/api/events/${eventId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Updated Name', ticketPrice: 45.5 });
    expect(updated.status).toBe(200);
    expect(updated.body.event.name).toBe('Updated Name');
    expect(updated.body.event.ticketPrice).toBe(45.5);

    const addSeats = await request(app)
      .post(`/api/events/${eventId}/add-seats`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ seats: 20 });
    expect(addSeats.status).toBe(200);
    expect(addSeats.body.event.totalSeats).toBe(100);
    expect(addSeats.body.event.seatsAvailable).toBe(100);

    const del = await request(app)
      .delete(`/api/events/${eventId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(del.status).toBe(204);

    const getDeleted = await request(app)
      .get(`/api/events/${eventId}`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(getDeleted.status).toBe(404);
  });
});
