import { BookingItem } from '../types/booking';
import { formatLocalDateTime, formatPrice } from './format';

function escapePdfText(text: string): string {
  return text
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

export function buildBookingPdfBytes(booking: BookingItem, attendeeName?: string): Uint8Array {
  const passCode = `#${booking.id.slice(0, 8).toUpperCase()}`;
  const lines = [
    'STAGEPASS E-TICKET',
    '========================================',
    `Pass Reference : ${passCode}`,
    `QR Payload     : STAGEPASS:${booking.id}`,
    `Status         : ${booking.status.toUpperCase()}`,
    '',
    `Event          : ${booking.event?.name ?? 'StagePass Event'}`,
    `Event Code     : ${booking.event?.eventCode ?? 'EVENT'}`,
    `Venue          : ${booking.event?.venue ?? 'Venue TBA'}`,
    `Date & Time    : ${formatLocalDateTime(booking.event?.dateTime ?? booking.bookedAt)} (IST)`,
    '',
    ...(attendeeName ? [`Attendee       : ${attendeeName}`] : []),
    `Tickets        : ${booking.tickets}`,
    `Total Paid     : ${formatPrice(booking.totalPrice).replace('₹', 'INR ')}`,
    `Booked At      : ${formatLocalDateTime(booking.bookedAt)}`,
    '========================================',
    'Present this pass or QR code at the venue entrance.',
  ];

  const streamLines = ['BT', '/F1 12 Tf', '50 740 Td', '18 TL'];
  for (const line of lines) {
    streamLines.push(`(${escapePdfText(line)}) Tj T*`);
  }
  streamLines.push('ET');
  const stream = streamLines.join('\n');

  const encoder = new TextEncoder();
  const objects = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n',
    `4 0 obj\n<< /Length ${encoder.encode(stream).length} >>\nstream\n${stream}\nendstream\nendobj\n`,
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Courier >>\nendobj\n',
  ];

  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  for (const obj of objects) {
    offsets.push(encoder.encode(pdf).length);
    pdf += obj;
  }
  const xrefStart = encoder.encode(pdf).length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`;

  return encoder.encode(pdf);
}

export function downloadBookingPdfTicket(booking: BookingItem, attendeeName?: string): void {
  const bytes = buildBookingPdfBytes(booking, attendeeName);
  const blob = new Blob([bytes.buffer as ArrayBuffer], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `stagepass-ticket-${booking.id.slice(0, 8)}.pdf`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
