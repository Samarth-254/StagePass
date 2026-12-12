import { describe, expect, it } from 'vitest';
import { BookingItem } from '../types/booking';
import { buildBookingIcs } from './icsExport';
import { buildBookingPdfBytes } from './pdfTicket';

const sampleBooking: BookingItem = {
  id: '14284880-1111-4222-8333-444444444444',
  eventId: 'ev-1',
  userId: 'u-1',
  tickets: 2,
  totalPrice: 1100,
  status: 'confirmed',
  bookedAt: '2026-12-10T08:00:00.000Z',
  canCancel: true,
  event: {
    id: 'ev-1',
    name: 'Indie Monsoon Live',
    eventCode: 'CON-MUM-01',
    venue: 'NSCI Dome, Mumbai',
    dateTime: '2026-12-25T13:30:00.000Z',
  },
};

describe('icsExport & pdfTicket', () => {
  it('builds valid RFC 5545 ICS calendar content', () => {
    const ics = buildBookingIcs(sampleBooking);
    expect(ics).toContain('BEGIN:VCALENDAR');
    expect(ics).toContain('BEGIN:VEVENT');
    expect(ics).toContain('SUMMARY:Indie Monsoon Live');
    expect(ics).toContain('LOCATION:NSCI Dome\\, Mumbai');
    expect(ics).toContain('DTSTART:20261225T133000Z');
    expect(ics).toContain('END:VEVENT');
    expect(ics).toContain('END:VCALENDAR');
  });

  it('builds a valid PDF 1.4 e-ticket containing pass reference and event details', () => {
    const pdfText = new TextDecoder().decode(buildBookingPdfBytes(sampleBooking, 'Aarav Sharma'));
    expect(pdfText.startsWith('%PDF-1.4')).toBe(true);
    expect(pdfText).toContain('#14284880');
    expect(pdfText).toContain('Indie Monsoon Live');
    expect(pdfText).toContain('Aarav Sharma');
    expect(pdfText.trim().endsWith('%%EOF')).toBe(true);
  });
});
