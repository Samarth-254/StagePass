import { describe, expect, it } from 'vitest';
import {
  buildEditableImportRows,
  summarizeImportSelection,
  validateImportFile,
} from './importRows';

describe('importRows utilities', () => {
  it('validates file type and 10MB size limit', () => {
    expect(validateImportFile(null).valid).toBe(false);

    const txt = new File(['hello'], 'notes.txt', { type: 'text/plain' });
    expect(validateImportFile(txt)).toEqual({
      valid: false,
      message: 'Please choose a PDF, PNG, or JPEG file.',
    });

    const pdf = new File(['%PDF-1.4'], 'schedule.pdf', { type: 'application/pdf' });
    expect(validateImportFile(pdf)).toEqual({ valid: true });

    const big = new File([new Uint8Array(10 * 1024 * 1024 + 1)], 'huge.png', {
      type: 'image/png',
    });
    expect(validateImportFile(big)).toEqual({
      valid: false,
      message: 'File size must not exceed 10 MB.',
    });
  });

  it('preselects valid rows, leaves invalid rows unselected, and computes summary', () => {
    const editable = buildEditableImportRows([
      {
        index: 0,
        status: 'valid',
        codeGenerated: true,
        errors: [],
        event: {
          eventCode: 'INDIE-261225',
          name: 'Indie Live',
          venue: 'Mumbai',
          category: 'concert',
          dateTime: '2026-12-25T12:30:00.000Z',
          ticketPrice: 999,
          totalSeats: 200,
        },
      },
      {
        index: 1,
        status: 'invalid',
        codeGenerated: false,
        errors: [{ field: 'dateTime', code: 'VALIDATION_ERROR', message: 'Past date' }],
        event: {
          eventCode: 'OLD-01',
          name: 'Old Event',
          venue: 'Delhi',
          category: 'sports',
          dateTime: '',
          ticketPrice: 100,
          totalSeats: 50,
        },
      },
    ]);

    expect(editable[0].selected).toBe(true);
    expect(editable[0].localDateTime).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/);
    expect(editable[1].selected).toBe(false);

    const summary = summarizeImportSelection(editable);
    expect(summary).toEqual({
      total: 2,
      validCount: 1,
      invalidCount: 1,
      selectedCount: 1,
      summaryText: '1 valid, 1 need attention',
    });
  });
});
