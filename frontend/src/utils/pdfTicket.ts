import QRCode from 'qrcode';
import { BookingItem } from '../types/booking';
import { formatLocalDateTime, formatPrice } from './format';

function escapePdfText(text: string): string {
  return text
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function drawText(
  ops: string[],
  font: 'F1' | 'F2',
  size: number,
  x: number,
  y: number,
  colorRgb: string,
  text: string,
): void {
  ops.push(`${colorRgb} rg`);
  ops.push(`BT /${font} ${size} Tf 1 0 0 1 ${x.toFixed(2)} ${y.toFixed(2)} Tm (${escapePdfText(text)}) Tj ET`);
}

function drawQrVector(ops: string[], payload: string, boxX: number, boxY: number, boxSize: number): void {
  const qr = QRCode.create(payload, { errorCorrectionLevel: 'M' });
  const count = qr.modules.size;
  const padding = 8;
  const innerSize = boxSize - padding * 2;
  const cell = innerSize / count;

  // White QR background + subtle border
  ops.push('1 1 1 rg');
  ops.push(`${boxX.toFixed(2)} ${boxY.toFixed(2)} ${boxSize.toFixed(2)} ${boxSize.toFixed(2)} re f`);
  ops.push('0.886 0.910 0.941 RG 0.75 w');
  ops.push(`${boxX.toFixed(2)} ${boxY.toFixed(2)} ${boxSize.toFixed(2)} ${boxSize.toFixed(2)} re S`);

  ops.push('0.059 0.090 0.165 rg');
  for (let row = 0; row < count; row++) {
    for (let col = 0; col < count; col++) {
      if (qr.modules.get(row, col)) {
        const x = boxX + padding + col * cell;
        // PDF y-axis is bottom-up
        const y = boxY + boxSize - padding - (row + 1) * cell;
        ops.push(`${x.toFixed(2)} ${y.toFixed(2)} ${(cell + 0.15).toFixed(2)} ${(cell + 0.15).toFixed(2)} re f`);
      }
    }
  }
}

export function buildBookingPdfBytes(booking: BookingItem, attendeeName?: string): Uint8Array {
  const passCode = `#${booking.id.slice(0, 8).toUpperCase()}`;
  const qrPayload = `STAGEPASS:${booking.id}`;
  const eventName = (booking.event?.name ?? 'StagePass Event').slice(0, 42);
  const eventCode = booking.event?.eventCode ?? 'EVENT';
  const venue = (booking.event?.venue ?? 'Venue TBA').slice(0, 48);
  const dateStr = `${formatLocalDateTime(booking.event?.dateTime ?? booking.bookedAt)} (IST)`;
  const priceStr = formatPrice(booking.totalPrice).replace('₹', 'INR ');
  const bookedStr = formatLocalDateTime(booking.bookedAt);
  const isCancelled = booking.status === 'cancelled';

  const ops: string[] = [];

  // Page subtle background
  ops.push('0.973 0.980 0.988 rg');
  ops.push('0 0 612 792 re f');

  // Ticket card container (x: 46..566, y: 270..732)
  const cardX = 46;
  const cardY = 270;
  const cardW = 520;
  const cardH = 462;

  ops.push('1 1 1 rg');
  ops.push(`${cardX} ${cardY} ${cardW} ${cardH} re f`);
  ops.push('0.886 0.910 0.941 RG 1 w');
  ops.push(`${cardX} ${cardY} ${cardW} ${cardH} re S`);

  // Brand Rose Header Banner (#e11d48)
  const headerH = 84;
  const headerY = cardY + cardH - headerH;
  ops.push('0.882 0.114 0.282 rg');
  ops.push(`${cardX} ${headerY} ${cardW} ${headerH} re f`);

  drawText(ops, 'F2', 22, cardX + 26, headerY + 46, '1 1 1', 'StagePass');
  drawText(ops, 'F1', 10, cardX + 26, headerY + 24, '0.996 0.894 0.918', 'OFFICIAL DIGITAL E-TICKET');

  // Pass reference & status on right side of header
  drawText(ops, 'F2', 16, cardX + cardW - 140, headerY + 48, '1 1 1', passCode);
  drawText(
    ops,
    'F2',
    9,
    cardX + cardW - 140,
    headerY + 26,
    isCancelled ? '0.996 0.792 0.792' : '0.820 0.980 0.898',
    isCancelled ? 'STATUS: CANCELLED' : 'STATUS: CONFIRMED',
  );

  // Left column: Event & Attendee details
  const leftX = cardX + 26;
  drawText(ops, 'F2', 10, leftX, headerY - 28, '0.882 0.114 0.282', eventCode.toUpperCase());
  drawText(ops, 'F2', 18, leftX, headerY - 52, '0.059 0.090 0.165', eventName);
  drawText(ops, 'F1', 11, leftX, headerY - 76, '0.278 0.333 0.412', venue);
  drawText(ops, 'F2', 11, leftX, headerY - 96, '0.059 0.090 0.165', dateStr);

  // Dashed-style horizontal divider
  const divY = headerY - 122;
  ops.push('0.886 0.910 0.941 RG 0.75 w');
  ops.push(`${leftX} ${divY} m ${cardX + cardW - 26} ${divY} l S`);

  // Detail rows on left
  let rowY = divY - 28;
  if (attendeeName) {
    drawText(ops, 'F1', 9, leftX, rowY, '0.580 0.639 0.722', 'ATTENDEE');
    drawText(ops, 'F2', 12, leftX, rowY - 16, '0.059 0.090 0.165', attendeeName.slice(0, 32));
    rowY -= 46;
  }

  drawText(ops, 'F1', 9, leftX, rowY, '0.580 0.639 0.722', 'TICKETS');
  drawText(
    ops,
    'F2',
    12,
    leftX,
    rowY - 16,
    '0.059 0.090 0.165',
    `${booking.tickets} ${booking.tickets === 1 ? 'Seat' : 'Seats'}`,
  );

  drawText(ops, 'F1', 9, leftX + 140, rowY, '0.580 0.639 0.722', 'TOTAL PAID');
  drawText(ops, 'F2', 12, leftX + 140, rowY - 16, '0.059 0.090 0.165', priceStr);

  rowY -= 46;
  drawText(ops, 'F1', 9, leftX, rowY, '0.580 0.639 0.722', 'BOOKED ON');
  drawText(ops, 'F1', 11, leftX, rowY - 16, '0.278 0.333 0.412', bookedStr);

  // Right column: Vector QR Code
  const qrSize = 148;
  const qrX = cardX + cardW - qrSize - 28;
  const qrY = divY - qrSize - 22;
  drawQrVector(ops, qrPayload, qrX, qrY, qrSize);
  drawText(ops, 'F2', 9, qrX + 24, qrY - 16, '0.278 0.333 0.412', 'SCAN AT ENTRANCE');

  // Footer strip inside card
  const footerH = 44;
  ops.push('0.973 0.980 0.988 rg');
  ops.push(`${cardX + 1} ${cardY + 1} ${cardW - 2} ${footerH} re f`);
  ops.push('0.886 0.910 0.941 RG 0.75 w');
  ops.push(`${cardX} ${cardY + footerH} m ${cardX + cardW} ${cardY + footerH} l S`);
  drawText(ops, 'F1', 9, leftX, cardY + 18, '0.392 0.455 0.545', `Pass ID: ${qrPayload}`);
  drawText(
    ops,
    'F1',
    9,
    cardX + cardW - 210,
    cardY + 18,
    '0.392 0.455 0.545',
    'Present this pass at the venue gate.',
  );

  const stream = ops.join('\n');
  const encoder = new TextEncoder();
  const objects = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> >>\nendobj\n',
    `4 0 obj\n<< /Length ${encoder.encode(stream).length} >>\nstream\n${stream}\nendstream\nendobj\n`,
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
    '6 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n',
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
