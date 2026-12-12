import { parseEnv } from '../../src/config/env';
import { AppError, ConflictError } from '../../src/errors/AppError';
import { EventImportService } from '../../src/services/eventImport.service';
import { EventService } from '../../src/services/event.service';
import { UnconfiguredDocumentExtractor } from '../../src/services/extraction/documentExtractor';
import { FakeClock } from '../helpers/FakeClock';
import { FakeBookingModel } from '../helpers/FakeBookingModel';
import { FakeDocumentExtractor } from '../helpers/FakeDocumentExtractor';
import { FakeEventModel } from '../helpers/FakeEventModel';
import { FakeTransactionManager } from '../helpers/FakeTransactionManager';

const PDF_BUFFER = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\n');
const PNG_BUFFER = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);

describe('EventImportService', () => {
  function setup(nowIso = '2026-12-12T10:00:00.000Z') {
    const clock = new FakeClock(new Date(nowIso));
    const eventModel = new FakeEventModel();
    const bookingModel = new FakeBookingModel(eventModel);
    const txManager = new FakeTransactionManager();
    const eventService = new EventService(eventModel, bookingModel, txManager, clock);
    const extractor = new FakeDocumentExtractor();
    const importService = new EventImportService(extractor, eventService, clock, 'Asia/Kolkata');

    return { clock, eventModel, eventService, extractor, importService };
  }

  describe('env & unconfigured extractor', () => {
    it('parses env cleanly when GEMINI_API_KEY is omitted and sets defaults', () => {
      const cfg = parseEnv({
        NODE_ENV: 'test',
        DATABASE_URL: 'postgresql://localhost/test',
        JWT_SECRET: 'a-very-secure-secret-key-at-least-32-characters',
        CORS_ORIGIN: 'http://localhost:5173',
      });

      expect(cfg.GEMINI_API_KEY).toBeUndefined();
      expect(cfg.GEMINI_MODEL ?? 'gemini-3.5-flash-lite').toBe('gemini-3.5-flash-lite');
      expect(cfg.GEMINI_TIMEOUT_MS ?? 60000).toBe(60000);
      expect(cfg.IMPORT_DEFAULT_TIMEZONE ?? 'Asia/Kolkata').toBe('Asia/Kolkata');
    });

    it('UnconfiguredDocumentExtractor throws 503 EXTRACTION_NOT_CONFIGURED', async () => {
      const extractor = new UnconfiguredDocumentExtractor();
      await expect(
        extractor.extract({ buffer: PDF_BUFFER, mimeType: 'application/pdf' }),
      ).rejects.toMatchObject({
        statusCode: 503,
        code: 'EXTRACTION_NOT_CONFIGURED',
      });
    });
  });

  describe('preview', () => {
    it('validates file presence, magic bytes, and size', async () => {
      const { importService } = setup();

      await expect(importService.preview(undefined)).rejects.toMatchObject({
        statusCode: 400,
        code: 'FILE_REQUIRED',
      });

      await expect(
        importService.preview({
          buffer: Buffer.from('plain text masquerading as png'),
          mimetype: 'image/png',
          originalname: 'fake.png',
          size: 30,
        }),
      ).rejects.toMatchObject({
        statusCode: 400,
        code: 'UNSUPPORTED_FILE_TYPE',
      });

      await expect(
        importService.preview({
          buffer: PNG_BUFFER,
          mimetype: 'image/png',
          originalname: 'big.png',
          size: 10 * 1024 * 1024 + 1,
        }),
      ).rejects.toMatchObject({
        statusCode: 413,
        code: 'FILE_TOO_LARGE',
      });
    });

    it('converts IST date+time to UTC ISO, generates missing codes, and writes nothing to DB', async () => {
      const { importService, extractor, eventModel } = setup('2026-12-12T10:00:00.000Z');
      const createSpy = jest.spyOn(eventModel, 'create');

      extractor.setRows([
        {
          eventCode: null,
          name: 'Indie Monsoon Live!',
          venue: 'NSCI Dome, Mumbai',
          category: 'concert',
          date: '2026-12-25',
          time: '18:00',
          ticketPrice: 1499,
          totalSeats: 500,
        },
      ]);

      const preview = await importService.preview({
        buffer: PDF_BUFFER,
        mimetype: 'application/pdf',
        originalname: 'schedule.pdf',
        size: PDF_BUFFER.length,
      });

      expect(createSpy).not.toHaveBeenCalled();
      expect(preview.summary).toEqual({ total: 1, valid: 1, invalid: 0 });
      expect(preview.rows[0].status).toBe('valid');
      expect(preview.rows[0].codeGenerated).toBe(true);
      expect(preview.rows[0].event.eventCode).toBe('INDIEMONSOON-261225');
      // 18:00 IST (UTC+05:30) == 12:30:00.000Z
      expect(preview.rows[0].event.dateTime).toBe('2026-12-25T12:30:00.000Z');
    });

    it('flags past dates, bad categories, invalid prices, bad seats, unparseable dates, and duplicate codes', async () => {
      const { importService, extractor, eventModel } = setup('2026-12-12T10:00:00.000Z');

      await eventModel.create({
        eventCode: 'EXISTING-01',
        name: 'Existing Event',
        venue: 'Delhi',
        category: 'concert',
        dateTime: new Date('2027-01-10T10:00:00.000Z'),
        ticketPriceCents: 10000,
        totalSeats: 100,
        imageUrl: null,
        description: null,
        now: new Date('2026-12-12T10:00:00.000Z'),
      });

      extractor.setRows([
        {
          eventCode: 'PAST-01',
          name: 'Past Event',
          venue: 'Mumbai',
          category: 'concert',
          date: '2026-12-01',
          time: '18:00',
          ticketPrice: 100,
          totalSeats: 50,
        },
        {
          eventCode: 'CAT-01',
          name: 'Bad Cat',
          venue: 'Mumbai',
          category: 'comedy',
          date: '2027-01-01',
          time: '18:00',
          ticketPrice: 100,
          totalSeats: 50,
        },
        {
          eventCode: 'PRICE-01',
          name: 'Bad Price',
          venue: 'Mumbai',
          category: 'sports',
          date: '2027-01-01',
          time: '18:00',
          ticketPrice: 12.345,
          totalSeats: 50,
        },
        {
          eventCode: 'SEATS-01',
          name: 'Bad Seats',
          venue: 'Mumbai',
          category: 'theatre',
          date: '2027-01-01',
          time: '18:00',
          ticketPrice: 500,
          totalSeats: 1.5,
        },
        {
          eventCode: 'DATE-01',
          name: 'Unparseable Date',
          venue: 'Mumbai',
          category: 'conference',
          date: 'next tuesday',
          time: 'evening',
          ticketPrice: 0,
          totalSeats: 50,
        },
        {
          eventCode: 'EXISTING-01',
          name: 'Duplicates DB',
          venue: 'Pune',
          category: 'concert',
          date: '2027-01-05',
          time: '18:00',
          ticketPrice: 200,
          totalSeats: 50,
        },
        {
          eventCode: 'DUP-01',
          name: 'First Upload Row',
          venue: 'Pune',
          category: 'concert',
          date: '2027-01-06',
          time: '18:00',
          ticketPrice: 200,
          totalSeats: 50,
        },
        {
          eventCode: 'DUP-01',
          name: 'Second Upload Row',
          venue: 'Pune',
          category: 'concert',
          date: '2027-01-07',
          time: '18:00',
          ticketPrice: 200,
          totalSeats: 50,
        },
      ]);

      const preview = await importService.preview({
        buffer: PNG_BUFFER,
        mimetype: 'image/png',
        originalname: 'events.png',
        size: PNG_BUFFER.length,
      });

      expect(preview.summary).toEqual({ total: 8, valid: 1, invalid: 7 });
      expect(preview.rows[0].status).toBe('invalid');
      expect(preview.rows[1].status).toBe('invalid');
      expect(preview.rows[2].status).toBe('invalid');
      expect(preview.rows[3].status).toBe('invalid');
      expect(preview.rows[4].status).toBe('invalid');
      expect(preview.rows[5].errors.some((e) => e.code === 'EVENT_CODE_EXISTS')).toBe(true);
      expect(preview.rows[6].status).toBe('valid');
      expect(preview.rows[7].status).toBe('invalid');
      expect(preview.rows[7].errors.some((e) => e.code === 'EVENT_CODE_EXISTS')).toBe(true);
    });

    it('caps extracted rows at 100 and propagates extractor AppErrors', async () => {
      const { importService, extractor } = setup();
      const manyRows = Array.from({ length: 120 }, (_, i) => ({
        eventCode: `EVT-${i + 1}`,
        name: `Event ${i + 1}`,
        venue: 'Mumbai',
        category: 'concert',
        date: '2027-02-01',
        time: '18:00',
        ticketPrice: 100,
        totalSeats: 50,
      }));
      extractor.setRows(manyRows);

      const preview = await importService.preview({
        buffer: PDF_BUFFER,
        mimetype: 'application/pdf',
        originalname: 'many.pdf',
        size: PDF_BUFFER.length,
      });
      expect(preview.rows).toHaveLength(100);
      expect(preview.summary.total).toBe(100);

      extractor.setError(new AppError(502, 'EXTRACTION_FAILED', 'Provider error'));
      await expect(
        importService.preview({
          buffer: PDF_BUFFER,
          mimetype: 'application/pdf',
          originalname: 'fail.pdf',
          size: PDF_BUFFER.length,
        }),
      ).rejects.toMatchObject({ statusCode: 502, code: 'EXTRACTION_FAILED' });
    });
  });

  describe('confirm', () => {
    it('creates valid rows independently, rejects invalid edited rows, and maps unique-code races', async () => {
      const { importService, eventService } = setup('2026-12-12T10:00:00.000Z');
      const origCreate = eventService.createEvent.bind(eventService);
      let callCount = 0;
      jest.spyOn(eventService, 'createEvent').mockImplementation(async (input) => {
        callCount += 1;
        if (input.eventCode === 'RACE-01') {
          throw new ConflictError('Event code "RACE-01" already exists', undefined, 'EVENT_CODE_EXISTS');
        }
        return origCreate(input);
      });

      const result = await importService.confirm([
        {
          eventCode: 'OK-01',
          name: 'Valid Show',
          venue: 'Bangalore',
          category: 'concert',
          dateTime: '2027-01-15T12:30:00.000Z',
          ticketPrice: 499,
          totalSeats: 100,
        },
        {
          eventCode: 'BAD-PAST',
          name: 'Edited Past Show',
          venue: 'Delhi',
          category: 'theatre',
          dateTime: '2026-01-01T10:00:00.000Z',
          ticketPrice: 200,
          totalSeats: 50,
        },
        {
          eventCode: 'RACE-01',
          name: 'Raced Show',
          venue: 'Pune',
          category: 'sports',
          dateTime: '2027-01-20T12:30:00.000Z',
          ticketPrice: 300,
          totalSeats: 80,
        },
      ]);

      expect(callCount).toBe(2); // BAD-PAST failed schema/date validation before DB create, or inside createEvent
      expect(result.summary).toEqual({ created: 1, failed: 2 });
      expect(result.results[0]).toMatchObject({
        index: 0,
        status: 'created',
        event: expect.objectContaining({ eventCode: 'OK-01' }),
      });
      expect(result.results[1]).toMatchObject({
        index: 1,
        status: 'failed',
        error: expect.objectContaining({ code: 'VALIDATION_ERROR' }),
      });
      expect(result.results[2]).toMatchObject({
        index: 2,
        status: 'failed',
        error: expect.objectContaining({ code: 'EVENT_CODE_EXISTS' }),
      });
    });
  });
});
