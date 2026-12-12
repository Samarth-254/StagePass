import { CreateEventPayload, EventCategory } from '../types/event';
import { ImportFieldError, ImportPreviewRow } from '../types/eventImport';

const ALLOWED_IMPORT_TYPES = new Set(['application/pdf', 'image/png', 'image/jpeg']);
const MAX_IMPORT_BYTES = 10 * 1024 * 1024;
const VALID_CATEGORIES = new Set<EventCategory>(['concert', 'conference', 'sports', 'theatre']);

export interface EditableImportRow {
  id: string;
  index: number;
  selected: boolean;
  status: 'valid' | 'invalid';
  codeGenerated: boolean;
  errors: ImportFieldError[];
  eventCode: string;
  name: string;
  venue: string;
  category: EventCategory;
  localDateTime: string;
  ticketPrice: string;
  totalSeats: string;
}

export function validateImportFile(
  file: File | null,
): { valid: true } | { valid: false; message: string } {
  if (!file) {
    return { valid: false, message: 'Please select a PDF, PNG, or JPEG file.' };
  }
  if (!ALLOWED_IMPORT_TYPES.has(file.type)) {
    return { valid: false, message: 'Please choose a PDF, PNG, or JPEG file.' };
  }
  if (file.size > MAX_IMPORT_BYTES) {
    return { valid: false, message: 'File size must not exceed 10 MB.' };
  }
  return { valid: true };
}

function isoToLocalInput(iso: string): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function buildEditableImportRows(rows: ImportPreviewRow[]): EditableImportRow[] {
  return rows.map((row) => {
    const cat = row.event.category.toLowerCase() as EventCategory;
    return {
      id: `${row.index}-${row.event.eventCode}`,
      index: row.index,
      selected: row.status === 'valid',
      status: row.status,
      codeGenerated: row.codeGenerated,
      errors: row.errors,
      eventCode: row.event.eventCode,
      name: row.event.name,
      venue: row.event.venue,
      category: VALID_CATEGORIES.has(cat) ? cat : 'concert',
      localDateTime: isoToLocalInput(row.event.dateTime),
      ticketPrice: row.event.ticketPrice >= 0 ? String(row.event.ticketPrice) : '',
      totalSeats: row.event.totalSeats > 0 ? String(row.event.totalSeats) : '',
    };
  });
}

export function summarizeImportSelection(rows: EditableImportRow[]): {
  total: number;
  validCount: number;
  invalidCount: number;
  selectedCount: number;
  summaryText: string;
} {
  const validCount = rows.filter((r) => r.status === 'valid').length;
  const invalidCount = rows.length - validCount;
  const selectedCount = rows.filter((r) => r.selected).length;
  return {
    total: rows.length,
    validCount,
    invalidCount,
    selectedCount,
    summaryText: `${validCount} valid, ${invalidCount} need attention`,
  };
}

export function toConfirmPayload(rows: EditableImportRow[]): CreateEventPayload[] {
  return rows
    .filter((row) => row.selected)
    .map((row) => {
      const parsedDate = row.localDateTime ? new Date(row.localDateTime) : null;
      const dateTime =
        parsedDate && !Number.isNaN(parsedDate.getTime())
          ? parsedDate.toISOString()
          : row.localDateTime;
      return {
        eventCode: row.eventCode.trim().toUpperCase(),
        name: row.name.trim(),
        venue: row.venue.trim(),
        category: row.category,
        dateTime,
        ticketPrice: Number(row.ticketPrice),
        totalSeats: Number(row.totalSeats),
      };
    });
}
