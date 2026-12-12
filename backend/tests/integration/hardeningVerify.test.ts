import bcrypt from 'bcryptjs';
import fs from 'node:fs/promises';
import jwt from 'jsonwebtoken';
import path from 'node:path';
import request from 'supertest';
import { createApp } from '../../src/app';
import { createDb } from '../../src/config/db';
import { env } from '../../src/config/env';
import { createContainer } from '../../src/container';
import { BookingController } from '../../src/controllers/booking.controller';
import { AdminModel } from '../../src/models/admin.model';
import { BookingModel } from '../../src/models/booking.model';
import { EventModel } from '../../src/models/event.model';
import { IdempotencyModel } from '../../src/models/idempotency.model';
import { UserModel } from '../../src/models/user.model';
import { BookingService } from '../../src/services/booking.service';
import { EmailService } from '../../src/services/email.service';
import { OtpService } from '../../src/services/otp.service';
import { FakeClock } from '../helpers/FakeClock';
import { resetDb } from '../helpers/dbTestHelpers';
import { KnexTransactionManager } from '../../src/utils/transaction';

const VALID_PNG = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
]);

describe('Hardening Verification (F2a-F2f)', () => {
  const db = createDb(env.DATABASE_URL);
  const clock = new FakeClock(new Date('2026-12-12T10:00:00.000Z'));
  const container = createContainer(db, clock);
  const app = createApp(container);
  const precomputedHash = bcrypt.hashSync('Password123!', 4);

  let adminToken = '';
  let userId = '';
  let userToken = '';
  let eventId = '';
  const createdUploadPaths: string[] = [];

  afterAll(async () => {
    for (const p of createdUploadPaths) {
      await fs.rm(p, { force: true }).catch(() => {});
    }
    await db.destroy();
  });

  beforeEach(async () => {
    clock.setNow(new Date('2026-12-12T10:00:00.000Z'));
    await resetDb(db);

    const [admin, user] = await db('users')
      .insert([
        { name: 'Admin', email: 'f2-admin@example.com', password_hash: precomputedHash, role: 'admin' },
        { name: 'User', email: 'f2-user@example.com', password_hash: precomputedHash, role: 'user' },
      ])
      .returning('id');

    adminToken = jwt.sign({ sub: admin.id, role: 'admin' }, env.JWT_SECRET, { expiresIn: '1h' });
    userId = user.id;
    userToken = jwt.sign({ sub: userId, role: 'user' }, env.JWT_SECRET, { expiresIn: '1h' });

    const [ev] = await db('events')
      .insert({
        event_code: 'F2-EVT-1',
        name: 'Verify Concert',
        venue: 'Mumbai, Hall "A"',
        category: 'concert',
        date_time: new Date('2027-02-01T18:00:00.000Z'),
        ticket_price: '500.00',
        total_seats: 20,
        seats_available: 20,
      })
      .returning('id');
    eventId = ev.id;
  });

  it('F2a: POST /api/events/:id/book {tickets} succeeds without verificationToken even when a configured EmailService is wired', async () => {
    const sentEmails: Array<{ to: string; subject: string }> = [];
    const configuredFakeEmail: EmailService = {
      async sendEmail(msg) {
        sentEmails.push({ to: msg.to, subject: msg.subject });
      },
    };
    const txManager = new KnexTransactionManager(db);
    const otpService = new OtpService(configuredFakeEmail, clock, env.JWT_SECRET);
    const bookingService = new BookingService(
      new BookingModel(db),
      new EventModel(db),
      txManager,
      clock,
      configuredFakeEmail,
      otpService,
      'admin@example.com',
      new UserModel(db),
      new IdempotencyModel(db),
    );
    const customApp = createApp({
      ...container,
      bookingController: new BookingController(bookingService, otpService),
    });

    const res = await request(customApp)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 2 })
      .expect(201);

    expect(res.body.booking.tickets).toBe(2);
    expect(res.body.booking.status).toBe('confirmed');
  });

  it('F2b: CSV export neutralizes formula prefixes (=, +, -, @, tab, CR) and escapes commas/quotes/newlines', async () => {
    await db('bookings').insert({
      user_id: userId,
      event_id: eventId,
      tickets: 1,
      total_price: '500.00',
      status: 'confirmed',
      booked_at: clock.now(),
      attendee_name: '=CMD("calc")',
      attendee_email: '+evil@example.com',
      attendee_phone: '-1234567',
    });

    const res = await request(app)
      .get('/api/admin/bookings/export')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    expect(res.headers['content-type']).toContain('text/csv');
    expect(res.text).toContain('\'=CMD(""calc"")');
    expect(res.text).toContain("'+evil@example.com");
    expect(res.text).toContain("'-1234567");
    expect(res.text).toContain('"Mumbai, Hall ""A"""');
  });

  it('F2c: upload validates magic bytes, rejects SVG and >3MB, enforces admin, uses random filenames, and serves nosniff', async () => {
    await request(app)
      .post('/api/uploads/image')
      .set('Authorization', `Bearer ${userToken}`)
      .set('Content-Type', 'image/png')
      .send(VALID_PNG)
      .expect(403);

    // Spoofed PNG header with plain text / SVG body
    await request(app)
      .post('/api/uploads/image')
      .set('Authorization', `Bearer ${adminToken}`)
      .set('Content-Type', 'image/png')
      .send(Buffer.from('<svg onload="alert(1)"></svg>'))
      .expect(400);

    await request(app)
      .post('/api/uploads/image')
      .set('Authorization', `Bearer ${adminToken}`)
      .set('Content-Type', 'image/svg+xml')
      .send(Buffer.from('<svg></svg>'))
      .expect(400);

    // >3MB rejected with 413
    const oversized = Buffer.concat([VALID_PNG, Buffer.alloc(3 * 1024 * 1024 + 64, 0x00)]);
    await request(app)
      .post('/api/uploads/image')
      .set('Authorization', `Bearer ${adminToken}`)
      .set('Content-Type', 'image/png')
      .send(oversized)
      .expect(413);

    const ok = await request(app)
      .post('/api/uploads/image')
      .set('Authorization', `Bearer ${adminToken}`)
      .set('Content-Type', 'image/png')
      .send(VALID_PNG)
      .expect(201);

    expect(ok.body.imageUrl).toMatch(/^\/uploads\/[0-9a-f-]{36}\.png$/);
    createdUploadPaths.push(path.resolve(process.cwd(), ok.body.imageUrl.replace(/^\//, '')));

    const served = await request(app).get(ok.body.imageUrl).expect(200);
    expect(served.headers['x-content-type-options']).toBe('nosniff');

    // Path traversal returns 404
    await request(app).get('/uploads/../../package.json').expect(404);
  });

  it('supports image/avif uploads with magic-byte validation', async () => {
    const validAvif = Buffer.from([
      0x00, 0x00, 0x00, 0x1c, 0x66, 0x74, 0x79, 0x70, 0x61, 0x76, 0x69, 0x66, 0x00, 0x00, 0x00, 0x00,
    ]);

    await request(app)
      .post('/api/uploads/image')
      .set('Authorization', `Bearer ${adminToken}`)
      .set('Content-Type', 'image/avif')
      .send(Buffer.from('not-an-avif-file'))
      .expect(400);

    const avifOk = await request(app)
      .post('/api/uploads/image')
      .set('Authorization', `Bearer ${adminToken}`)
      .set('Content-Type', 'image/avif')
      .send(validAvif)
      .expect(201);

    expect(avifOk.body.imageUrl).toMatch(/^\/uploads\/[0-9a-f-]{36}\.avif$/);
    createdUploadPaths.push(path.resolve(process.cwd(), avifOk.body.imageUrl.replace(/^\//, '')));
  });

  it('F2d: 20 parallel check-ins yield 1 x 200 and 19 x 409; cancelled/malformed/user rejected', async () => {
    const bookRes = await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 1 })
      .expect(201);
    const bookingId = bookRes.body.booking.id as string;

    const results = await Promise.all(
      Array.from({ length: 20 }, () =>
        request(app)
          .post('/api/admin/bookings/check-in')
          .set('Authorization', `Bearer ${adminToken}`)
          .send({ code: `STAGEPASS:${bookingId}` }),
      ),
    );

    expect(results.filter((r) => r.status === 200)).toHaveLength(1);
    expect(results.filter((r) => r.status === 409)).toHaveLength(19);
    expect(results.find((r) => r.status === 409)?.body.error.code).toBe('ALREADY_CHECKED_IN');

    // Cancelled booking cannot be checked in
    const book2 = await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 1 })
      .expect(201);
    await request(app)
      .post(`/api/bookings/${book2.body.booking.id}/cancel`)
      .set('Authorization', `Bearer ${userToken}`)
      .expect(200);
    const cancCheckIn = await request(app)
      .post('/api/admin/bookings/check-in')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ code: book2.body.booking.id })
      .expect(409);
    expect(cancCheckIn.body.error.code).toBe('ALREADY_CANCELLED');

    await request(app)
      .post('/api/admin/bookings/check-in')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ code: 'bad!' })
      .expect(400);

    await request(app)
      .post('/api/admin/bookings/check-in')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ code: bookingId })
      .expect(403);
  });

  it('F2e: admin endpoints enforce 401/403 and PATCH /api/auth/profile blocks email/role mass assignment', async () => {
    for (const ep of ['/api/admin/analytics', '/api/admin/bookings', '/api/admin/bookings/export']) {
      await request(app).get(ep).expect(401);
      await request(app).get(ep).set('Authorization', `Bearer ${userToken}`).expect(403);
    }

    await request(app)
      .patch('/api/auth/profile')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ name: 'Hacker', email: 'hacked@example.com' })
      .expect(400);

    await request(app)
      .patch('/api/auth/profile')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ name: 'Hacker', role: 'admin' })
      .expect(400);

    const dbUser = await db('users').where({ id: userId }).first();
    expect(dbUser.email).toBe('f2-user@example.com');
    expect(dbUser.role).toBe('user');
  });

  it('F2f: OTP limits wrong attempts, binds token to user+event+email, and expires', async () => {
    const sentCodes: string[] = [];
    const fakeEmail: EmailService = {
      async sendEmail(msg) {
        const m = /\b(\d{6})\b/.exec(msg.textContent ?? '');
        if (m) sentCodes.push(m[1]);
      },
    };
    const otpService = new OtpService(fakeEmail, clock, env.JWT_SECRET);

    await otpService.sendBookingOtp(userId, eventId, 'f2-user@example.com');
    expect(sentCodes).toHaveLength(1);

    // 5 wrong attempts invalidate the OTP
    for (let i = 0; i < 5; i++) {
      expect(() =>
        otpService.verifyBookingOtp(userId, eventId, 'f2-user@example.com', '000000'),
      ).toThrow(/invalid/i);
    }
    expect(() =>
      otpService.verifyBookingOtp(userId, eventId, 'f2-user@example.com', sentCodes[0]),
    ).toThrow(/too many|no verification code/i);

    // Issue fresh code, verify, check binding + expiry
    await otpService.sendBookingOtp(userId, eventId, 'f2-user@example.com');
    const token = otpService.verifyBookingOtp(userId, eventId, 'f2-user@example.com', sentCodes[1]);

    expect(() =>
      otpService.assertValidVerificationToken(token, 'other-user', eventId, 'f2-user@example.com'),
    ).toThrow();
    expect(() =>
      otpService.assertValidVerificationToken(token, userId, 'other-event', 'f2-user@example.com'),
    ).toThrow();
    expect(() =>
      otpService.assertValidVerificationToken(token, userId, eventId, 'other@example.com'),
    ).toThrow();

    // Advance clock past 15m token expiry
    clock.setNow(new Date(clock.now().getTime() + 16 * 60 * 1000));
    expect(() =>
      otpService.assertValidVerificationToken(token, userId, eventId, 'f2-user@example.com'),
    ).toThrow();

    // AdminModel smoke check
    const adminModel = new AdminModel(db);
    expect(adminModel).toBeDefined();
  });
});
