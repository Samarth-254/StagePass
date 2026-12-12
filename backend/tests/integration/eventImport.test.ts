import request from 'supertest';
import { createApp } from '../../src/app';
import { createDb } from '../../src/config/db';
import { env } from '../../src/config/env';
import { createContainer } from '../../src/container';
import { AppError } from '../../src/errors/AppError';
import { UnconfiguredDocumentExtractor } from '../../src/services/extraction/documentExtractor';
import { FakeClock } from '../helpers/FakeClock';
import { FakeDocumentExtractor } from '../helpers/FakeDocumentExtractor';
import { resetDb } from '../helpers/dbTestHelpers';

const PDF_BUFFER = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\n');

describe('Event Import Integration (/api/events/import)', () => {
  const db = createDb(env.DATABASE_URL);
  const clock = new FakeClock(new Date('2026-12-12T10:00:00.000Z'));
  const fakeExtractor = new FakeDocumentExtractor();

  const container = createContainer(db, clock, fakeExtractor);
  const app = createApp(container);

  afterAll(async () => {
    await db.destroy();
  });

  let adminToken = '';
  let userToken = '';

  beforeEach(async () => {
    await resetDb(db);
    fakeExtractor.setRows([]);
    fakeExtractor.calls = [];

    await request(app).post('/api/auth/register').send({
      name: 'Regular User',
      email: 'user@example.com',
      password: 'Password123!',
    });
    const userLogin = await request(app).post('/api/auth/login').send({
      email: 'user@example.com',
      password: 'Password123!',
    });
    userToken = userLogin.body.token;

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

  it('requires authentication (401) and admin role (403)', async () => {
    await request(app).post('/api/events/import/preview').expect(401);

    const userRes = await request(app)
      .post('/api/events/import/preview')
      .set('Authorization', `Bearer ${userToken}`)
      .attach('file', PDF_BUFFER, { filename: 'events.pdf', contentType: 'application/pdf' })
      .expect(403);
    expect(userRes.body.error.code).toBe('FORBIDDEN');

    await request(app)
      .post('/api/events/import/confirm')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ events: [] })
      .expect(403);
  });

  it('rejects missing file (400), wrong magic bytes/type (400), and >10MB file (413)', async () => {
    const noFile = await request(app)
      .post('/api/events/import/preview')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(400);
    expect(noFile.body.error.code).toBe('FILE_REQUIRED');

    const badText = await request(app)
      .post('/api/events/import/preview')
      .set('Authorization', `Bearer ${adminToken}`)
      .attach('file', Buffer.from('hello world'), { filename: 'notes.txt', contentType: 'text/plain' })
      .expect(400);
    expect(badText.body.error.code).toBe('UNSUPPORTED_FILE_TYPE');

    const spoofedPng = await request(app)
      .post('/api/events/import/preview')
      .set('Authorization', `Bearer ${adminToken}`)
      .attach('file', Buffer.from('not really a png'), {
        filename: 'spoof.png',
        contentType: 'image/png',
      })
      .expect(400);
    expect(spoofedPng.body.error.code).toBe('UNSUPPORTED_FILE_TYPE');

    const oversized = Buffer.alloc(10 * 1024 * 1024 + 10, 0x25);
    const tooBig = await request(app)
      .post('/api/events/import/preview')
      .set('Authorization', `Bearer ${adminToken}`)
      .attach('file', oversized, { filename: 'huge.pdf', contentType: 'application/pdf' })
      .expect(413);
    expect(tooBig.body.error.code).toBe('FILE_TOO_LARGE');
  });

  it('preview returns validated rows without writing to the database', async () => {
    fakeExtractor.setRows([
      {
        eventCode: 'IMP-01',
        name: 'Future Concert',
        venue: 'Mumbai',
        category: 'concert',
        date: '2027-01-15',
        time: '19:00',
        ticketPrice: 750,
        totalSeats: 200,
      },
      {
        eventCode: 'IMP-PAST',
        name: 'Past Event',
        venue: 'Delhi',
        category: 'sports',
        date: '2026-01-01',
        time: '10:00',
        ticketPrice: 100,
        totalSeats: 50,
      },
    ]);

    const res = await request(app)
      .post('/api/events/import/preview')
      .set('Authorization', `Bearer ${adminToken}`)
      .attach('file', PDF_BUFFER, { filename: 'schedule.pdf', contentType: 'application/pdf' })
      .expect(200);

    expect(res.body.summary).toEqual({ total: 2, valid: 1, invalid: 1 });
    expect(res.body.rows[0].status).toBe('valid');
    expect(res.body.rows[1].status).toBe('invalid');

    const countRow = await db('events').count<{ count: string }[]>('* as count').first();
    expect(Number(countRow?.count ?? 0)).toBe(0);
  });

  it('confirm creates only valid rows, returns per-row results, and created events appear in GET /api/events', async () => {
    const confirmRes = await request(app)
      .post('/api/events/import/confirm')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        events: [
          {
            eventCode: 'IMP-OK-1',
            name: 'Confirmed Gala',
            venue: 'Bengaluru',
            category: 'conference',
            dateTime: '2027-02-10T12:30:00.000Z',
            ticketPrice: 499,
            totalSeats: 150,
          },
          {
            eventCode: 'IMP-BAD-1',
            name: 'Past Gala',
            venue: 'Bengaluru',
            category: 'conference',
            dateTime: '2026-01-01T12:30:00.000Z',
            ticketPrice: 499,
            totalSeats: 150,
          },
        ],
      })
      .expect(200);

    expect(confirmRes.body.summary).toEqual({ created: 1, failed: 1 });
    expect(confirmRes.body.results[0].status).toBe('created');
    expect(confirmRes.body.results[1].status).toBe('failed');

    const listRes = await request(app)
      .get('/api/events')
      .set('Authorization', `Bearer ${userToken}`)
      .expect(200);

    expect(listRes.body.data).toHaveLength(1);
    expect(listRes.body.data[0].eventCode).toBe('IMP-OK-1');
  });

  it('maps extractor AppErrors to standard error shape without leaking internals', async () => {
    fakeExtractor.setError(
      new AppError(502, 'EXTRACTION_FAILED', 'Document extraction service failed.'),
    );

    const res = await request(app)
      .post('/api/events/import/preview')
      .set('Authorization', `Bearer ${adminToken}`)
      .attach('file', PDF_BUFFER, { filename: 'schedule.pdf', contentType: 'application/pdf' })
      .expect(502);

    expect(res.body).toEqual({
      error: {
        code: 'EXTRACTION_FAILED',
        message: 'Document extraction service failed.',
      },
    });
  });

  it('boots cleanly without GEMINI_API_KEY and returns 503 EXTRACTION_NOT_CONFIGURED on preview', async () => {
    const unconfiguredContainer = createContainer(db, clock, new UnconfiguredDocumentExtractor());
    const unconfiguredApp = createApp(unconfiguredContainer);

    const healthRes = await request(unconfiguredApp).get('/api/health').expect(200);
    expect(healthRes.body.status).toBe('ok');

    const previewRes = await request(unconfiguredApp)
      .post('/api/events/import/preview')
      .set('Authorization', `Bearer ${adminToken}`)
      .attach('file', PDF_BUFFER, { filename: 'schedule.pdf', contentType: 'application/pdf' })
      .expect(503);

    expect(previewRes.body.error.code).toBe('EXTRACTION_NOT_CONFIGURED');
  });
});
