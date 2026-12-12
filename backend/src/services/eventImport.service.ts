import { AppError, ValidationError } from '../errors/AppError';
import { PublicEvent } from '../models/event.model';
import { Clock } from '../utils/clock';
import { CreateEventInput, EventService } from './event.service';
import { DocumentExtractor, RawExtractedEvent } from './extraction/documentExtractor';

export const MAX_IMPORT_FILE_BYTES = 10 * 1024 * 1024;
export const MAX_IMPORT_ROWS = 100;

export interface UploadedImportFile {
  buffer: Buffer;
  mimetype: string;
  originalname: string;
  size: number;
}

export interface ImportFieldError {
  field: string;
  code: string;
  message: string;
}

export interface NormalizedImportEvent {
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  dateTime: string;
  ticketPrice: number;
  totalSeats: number;
}

export interface ImportPreviewRow {
  index: number;
  status: 'valid' | 'invalid';
  event: NormalizedImportEvent;
  codeGenerated: boolean;
  errors: ImportFieldError[];
}

export interface ImportPreviewResult {
  rows: ImportPreviewRow[];
  summary: {
    total: number;
    valid: number;
    invalid: number;
  };
}

export interface ImportConfirmRowResult {
  index: number;
  status: 'created' | 'failed';
  event?: PublicEvent;
  error?: {
    code: string;
    message: string;
  };
}

export interface ImportConfirmResult {
  results: ImportConfirmRowResult[];
  summary: {
    created: number;
    failed: number;
  };
}

function detectFileMimeByMagicBytes(buffer: Buffer): string | null {
  if (buffer.length >= 5 && buffer.subarray(0, 5).toString('ascii') === '%PDF-') {
    return 'application/pdf';
  }
  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return 'image/png';
  }
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'image/jpeg';
  }
  return null;
}

function getTimeZoneOffsetMs(utcMs: number, timeZone: string): number {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });

  const parts = formatter.formatToParts(new Date(utcMs));
  const map: Record<string, number> = {};
  for (const part of parts) {
    if (part.type !== 'literal') {
      map[part.type] = Number(part.value);
    }
  }
  const hour = map.hour === 24 ? 0 : map.hour;
  const tzAsUtc = Date.UTC(map.year, map.month - 1, map.day, hour, map.minute, map.second);
  return tzAsUtc - utcMs;
}

function localDateTimeToUtcIso(
  dateStr: string | null,
  timeStr: string | null,
  timeZone: string,
): string | null {
  if (!dateStr) return null;
  const dateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (!dateMatch) return null;

  const year = Number(dateMatch[1]);
  const month = Number(dateMatch[2]);
  const day = Number(dateMatch[3]);

  const checkDate = new Date(Date.UTC(year, month - 1, day));
  if (
    checkDate.getUTCFullYear() !== year ||
    checkDate.getUTCMonth() !== month - 1 ||
    checkDate.getUTCDate() !== day
  ) {
    return null;
  }

  let hour = 0;
  let minute = 0;
  let second = 0;
  if (timeStr !== null && timeStr.trim() !== '') {
    const timeMatch = /^(\d{1,2}):(\d{2})(?::(\d{2}))?$/.exec(timeStr.trim());
    if (!timeMatch) return null;
    hour = Number(timeMatch[1]);
    minute = Number(timeMatch[2]);
    second = timeMatch[3] ? Number(timeMatch[3]) : 0;
    if (hour > 23 || minute > 59 || second > 59) return null;
  }

  const utcGuess = Date.UTC(year, month - 1, day, hour, minute, second);
  const offset1 = getTimeZoneOffsetMs(utcGuess, timeZone);
  const candidate1 = utcGuess - offset1;
  const offset2 = getTimeZoneOffsetMs(candidate1, timeZone);
  return new Date(utcGuess - offset2).toISOString();
}

function generateDeterministicEventCode(name: string | null, dateStr: string | null, index: number): string {
  const rawSlug = (name ?? 'EVENT').replace(/[^A-Za-z0-9]/g, '').toUpperCase();
  const slug = (rawSlug.slice(0, 12) || `EVT${index + 1}`);
  const dateMatch = dateStr ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim()) : null;
  const suffix = dateMatch
    ? `${dateMatch[1].slice(2)}${dateMatch[2]}${dateMatch[3]}`
    : String(index + 1).padStart(4, '0');
  return `${slug}-${suffix}`.slice(0, 30);
}

/**
 * Orchestrates PDF/image event extraction, dry-run validation, and per-row import confirmation.
 */
export class EventImportService {
  constructor(
    private readonly extractor: DocumentExtractor,
    private readonly eventService: EventService,
    private readonly clock: Clock,
    private readonly defaultTimezone: string,
  ) {}

  async preview(file: UploadedImportFile | undefined): Promise<ImportPreviewResult> {
    if (!file || !file.buffer) {
      throw new ValidationError('A PDF, PNG, or JPEG file is required.', undefined, 'FILE_REQUIRED');
    }
    if (file.size > MAX_IMPORT_FILE_BYTES || file.buffer.length > MAX_IMPORT_FILE_BYTES) {
      throw new AppError(413, 'FILE_TOO_LARGE', 'File size must not exceed 10 MB.');
    }

    const detectedMime = detectFileMimeByMagicBytes(file.buffer);
    if (!detectedMime) {
      throw new ValidationError(
        'Unsupported file type. Upload a valid PDF, PNG, or JPEG file.',
        undefined,
        'UNSUPPORTED_FILE_TYPE',
      );
    }

    const rawRows = await this.extractor.extract({
      buffer: file.buffer,
      mimeType: detectedMime,
    });

    if (rawRows.length === 0) {
      throw new AppError(422, 'NO_EVENTS_FOUND', 'No events were found in the uploaded document.');
    }

    const cappedRows = rawRows.slice(0, MAX_IMPORT_ROWS);
    const seenCodes = new Set<string>();
    const rows: ImportPreviewRow[] = [];

    for (let index = 0; index < cappedRows.length; index++) {
      const raw = cappedRows[index];
      const row = await this.normalizeAndValidateRow(raw, index, seenCodes);
      rows.push(row);
    }

    const valid = rows.filter((r) => r.status === 'valid').length;
    return {
      rows,
      summary: {
        total: rows.length,
        valid,
        invalid: rows.length - valid,
      },
    };
  }

  private async normalizeAndValidateRow(
    raw: RawExtractedEvent,
    index: number,
    seenCodes: Set<string>,
  ): Promise<ImportPreviewRow> {
    const codeGenerated = !raw.eventCode || raw.eventCode.trim() === '';
    const eventCode = codeGenerated
      ? generateDeterministicEventCode(raw.name, raw.date, index)
      : raw.eventCode!.trim().toUpperCase();

    const dateTime = localDateTimeToUtcIso(raw.date, raw.time, this.defaultTimezone);
    const normalized: NormalizedImportEvent = {
      eventCode,
      name: raw.name?.trim() ?? '',
      venue: raw.venue?.trim() ?? '',
      category: raw.category?.trim().toLowerCase() ?? '',
      dateTime: dateTime ?? '',
      ticketPrice: raw.ticketPrice ?? -1,
      totalSeats: raw.totalSeats ?? 0,
    };

    const errors: ImportFieldError[] = [];
    if (!dateTime) {
      errors.push({
        field: 'dateTime',
        code: 'VALIDATION_ERROR',
        message: 'Could not parse event date/time into a valid timestamp.',
      });
    }

    const validation = await this.eventService.validateCreateCandidate({
      ...normalized,
      dateTime: dateTime ?? new Date(this.clock.now().getTime() + 86400000).toISOString(),
    });

    if (!validation.valid) {
      for (const err of validation.errors) {
        if (err.field === 'dateTime' && !dateTime) continue;
        errors.push(err);
      }
    }

    if (seenCodes.has(eventCode)) {
      if (!errors.some((e) => e.field === 'eventCode' && e.code === 'EVENT_CODE_EXISTS')) {
        errors.push({
          field: 'eventCode',
          code: 'EVENT_CODE_EXISTS',
          message: `Duplicate event code "${eventCode}" within this upload.`,
        });
      }
    } else if (eventCode) {
      seenCodes.add(eventCode);
    }

    return {
      index,
      status: errors.length === 0 ? 'valid' : 'invalid',
      event: normalized,
      codeGenerated,
      errors,
    };
  }

  async confirm(events: unknown[]): Promise<ImportConfirmResult> {
    const list = events.slice(0, MAX_IMPORT_ROWS);
    const results: ImportConfirmRowResult[] = [];

    for (let index = 0; index < list.length; index++) {
      const candidate = list[index];
      const validation = await this.eventService.validateCreateCandidate(candidate);
      if (!validation.valid) {
        const firstErr = validation.errors[0];
        results.push({
          index,
          status: 'failed',
          error: {
            code: firstErr?.code ?? 'VALIDATION_ERROR',
            message: firstErr?.message ?? 'Invalid event data.',
          },
        });
        continue;
      }

      try {
        const created = await this.eventService.createEvent(candidate as CreateEventInput);
        results.push({
          index,
          status: 'created',
          event: created,
        });
      } catch (err) {
        if (err instanceof AppError) {
          results.push({
            index,
            status: 'failed',
            error: {
              code: err.code,
              message: err.message,
            },
          });
        } else {
          results.push({
            index,
            status: 'failed',
            error: {
              code: 'INTERNAL_ERROR',
              message: 'Failed to create event.',
            },
          });
        }
      }
    }

    const created = results.filter((r) => r.status === 'created').length;
    return {
      results,
      summary: {
        created,
        failed: results.length - created,
      },
    };
  }
}
