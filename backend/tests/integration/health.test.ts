import request from 'supertest';
import { createApp } from '../../src/app';
import { HealthController } from '../../src/controllers/health.controller';
import { FakeClock } from '../helpers/FakeClock';

describe('App skeleton & GET /api/health', () => {
  const fixedDate = new Date('2026-08-01T10:30:00.000Z');

  function buildTestApp() {
    const clock = new FakeClock(fixedDate);
    const healthController = new HealthController(clock);
    return createApp({
      corsOrigin: 'http://localhost:5173',
      healthController,
    });
  }

  it('GET /api/health returns 200 with status ok and ISO timestamp from injected Clock', async () => {
    const app = buildTestApp();

    const response = await request(app).get('/api/health');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      status: 'ok',
      timestamp: fixedDate.toISOString(),
    });
  });

  it('returns 404 in standard error shape for unknown routes', async () => {
    const app = buildTestApp();

    const response = await request(app).get('/api/non-existent-route');

    expect(response.status).toBe(404);
    expect(response.body).toEqual({
      error: {
        code: 'NOT_FOUND',
        message: expect.stringContaining('/api/non-existent-route'),
      },
    });
  });

  it('returns 400 in standard error shape for malformed JSON body', async () => {
    const app = buildTestApp();

    const response = await request(app)
      .post('/api/health')
      .set('Content-Type', 'application/json')
      .send('{"invalidJson": ');

    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      error: {
        code: 'INVALID_JSON',
        message: expect.any(String),
      },
    });
  });

  it('rejects oversized request bodies exceeding 10kb', async () => {
    const app = buildTestApp();
    const oversizedPayload = { data: 'x'.repeat(15 * 1024) };

    const response = await request(app)
      .post('/api/health')
      .set('Content-Type', 'application/json')
      .send(oversizedPayload);

    expect(response.status).toBe(413);
    expect(response.body).toEqual({
      error: {
        code: 'PAYLOAD_TOO_LARGE',
        message: expect.any(String),
      },
    });
  });
});
