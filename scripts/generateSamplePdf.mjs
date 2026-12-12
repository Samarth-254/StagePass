import fs from 'node:fs';
import path from 'node:path';

/**
 * Generates a minimal, valid PDF 1.4 document with sample events for Gemini Vision import testing.
 * Contains 6 events: 4 valid future events, 1 missing event code, and 1 deliberately invalid past date.
 */
const lines = [
  'STAGEPASS 2027 EVENT SCHEDULE',
  'All times are in IST (Asia/Kolkata).',
  '------------------------------------------------------------------------',
  '1. Code: CON-DEL-271 | Name: Sunburn Arena Delhi | Venue: JLN Stadium, New Delhi',
  '   Category: concert | Date: 2027-02-14 | Time: 19:00 | Price: 1799 | Seats: 800',
  '',
  '2. Code: CNF-BLR-272 | Name: React India Summit | Venue: KTPO, Bengaluru',
  '   Category: conference | Date: 2027-03-05 | Time: 09:30 | Price: 2499 | Seats: 450',
  '',
  '3. (No Code) | Name: Acoustic Rooftop Session | Venue: Khar Social, Mumbai',
  '   Category: concert | Date: 2027-03-18 | Time: 20:00 | Price: 0 | Seats: 120',
  '',
  '4. Code: SPT-CHE-274 | Name: Chennai Super Slam | Venue: SDAT Tennis Stadium, Chennai',
  '   Category: sports | Date: 2027-04-02 | Time: 17:30 | Price: 850 | Seats: 600',
  '',
  '5. Code: THR-HYD-275 | Name: Monsoon Improv Night | Venue: Lamakaan, Hyderabad',
  '   Category: theatre | Date: 2027-04-20 | Time: 19:30 | Price: 450 | Seats: 150',
  '',
  '6. Code: PAST-ERR-01 | Name: Expired Heritage Walk | Venue: Old Delhi',
  '   Category: theatre | Date: 2024-01-10 | Time: 08:00 | Price: 300 | Seats: 40',
];

function escapePdfText(text) {
  return text.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
}

const contentLines = ['BT', '/F1 10 Tf', '40 760 Td', '14 TL'];
for (const line of lines) {
  contentLines.push(`(${escapePdfText(line)}) Tj T*`);
}
contentLines.push('ET');
const streamContent = contentLines.join('\n');

const objects = [
  '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
  '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
  '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n',
  `4 0 obj\n<< /Length ${Buffer.byteLength(streamContent, 'utf8')} >>\nstream\n${streamContent}\nendstream\nendobj\n`,
  '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
];

let pdf = '%PDF-1.4\n';
const offsets = [0];
for (const obj of objects) {
  offsets.push(Buffer.byteLength(pdf, 'utf8'));
  pdf += obj;
}
const xrefStart = Buffer.byteLength(pdf, 'utf8');
pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
for (let i = 1; i <= objects.length; i++) {
  pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
}
pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`;

const outPath = path.resolve('docs/samples/sample-events.pdf');
fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, pdf, 'utf8');
console.log(`Generated ${outPath} (${Buffer.byteLength(pdf, 'utf8')} bytes)`);
