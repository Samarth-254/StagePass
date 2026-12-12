import { BookingItem } from '../types/booking';

function formatIcsUtc(dateIso: string): string {
  const date = new Date(dateIso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}T${pad(date.getUTCHours())}${pad(date.getUTCMinutes())}${pad(date.getUTCSeconds())}Z`;
}

function escapeIcsText(text: string): string {
  return text.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
}

export function buildBookingIcs(booking: BookingItem): string {
  const start = new Date(booking.event?.dateTime ?? booking.bookedAt);
  const end = new Date(start.getTime() + 2 * 60 * 60 * 1000);
  const passCode = `#${booking.id.slice(0, 8).toUpperCase()}`;
  const eventName = booking.event?.name ?? 'StagePass Event';
  const venue = booking.event?.venue ?? 'Venue TBA';
  const eventCode = booking.event?.eventCode ?? 'EVENT';

  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//StagePass//Event Ticket Booking//EN',
    'BEGIN:VEVENT',
    `UID:${booking.id}@stagepass.local`,
    `DTSTAMP:${formatIcsUtc(booking.bookedAt)}`,
    `DTSTART:${formatIcsUtc(start.toISOString())}`,
    `DTEND:${formatIcsUtc(end.toISOString())}`,
    `SUMMARY:${escapeIcsText(eventName)}`,
    `LOCATION:${escapeIcsText(venue)}`,
    `DESCRIPTION:${escapeIcsText(`StagePass E-Ticket ${passCode} (${eventCode}) - ${booking.tickets} ticket(s)`)}`,
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ].join('\r\n');
}

export function downloadBookingIcs(booking: BookingItem): void {
  const ics = buildBookingIcs(booking);
  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  const codeSlug = (booking.event?.eventCode ?? 'event').toLowerCase();
  link.download = `stagepass-${codeSlug}-${booking.id.slice(0, 8)}.ics`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
