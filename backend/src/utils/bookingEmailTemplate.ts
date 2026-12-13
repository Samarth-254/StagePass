import type { PublicBooking } from '../services/booking.service';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatIstDate(iso?: string): string {
  if (!iso) return 'TBA';
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date(iso));
}

function formatIstTime(iso?: string): string {
  if (!iso) return 'TBA';
  return `${new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(new Date(iso))} IST`;
}

function formatInr(amount: number): string {
  if (amount === 0) return 'Free';
  return `₹${new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount)}`;
}

export interface BookingConfirmationEmailInput {
  booking: PublicBooking;
  attendee?: { name?: string; email?: string; phone?: string };
}

export interface GeneratedEmail {
  subject: string;
  htmlContent: string;
  textContent: string;
}

/**
 * Builds a District-inspired StagePass booking confirmation email with embedded QR code,
 * IST event date/time, Google Maps venue directions, and attendee summary.
 */
export function buildBookingConfirmationEmail({
  booking,
  attendee,
}: BookingConfirmationEmailInput): GeneratedEmail {
  const passCode = booking.id.slice(0, 8).toUpperCase();
  const eventName = booking.event?.name ?? 'Event';
  const eventCode = booking.event?.eventCode ?? 'STAGEPASS';
  const eventVenue = booking.event?.venue ?? 'Venue TBA';
  const dateStr = formatIstDate(booking.event?.dateTime);
  const timeStr = formatIstTime(booking.event?.dateTime);
  const bookedAtStr = `${formatIstDate(booking.bookedAt)}, ${formatIstTime(booking.bookedAt)}`;
  const ticketLabel = `${booking.tickets} ${booking.tickets === 1 ? 'Ticket' : 'Tickets'}`;
  const paidStr = formatInr(booking.totalPrice);

  const qrPayload = `STAGEPASS:${booking.id}`;
  const qrImageUrl = `https://api.qrserver.com/v1/create-qr-code/?size=220x220&margin=8&data=${encodeURIComponent(qrPayload)}`;
  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(eventVenue)}`;

  const safeEventName = escapeHtml(eventName);
  const safeEventCode = escapeHtml(eventCode);
  const safeVenue = escapeHtml(eventVenue);
  const safeAttendeeName = escapeHtml(attendee?.name?.trim() || 'Guest');
  const safeAttendeeEmail = escapeHtml(attendee?.email?.trim() || '');
  const safeAttendeePhone = escapeHtml(attendee?.phone?.trim() || '');

  const subject = `Here are your tickets! ${eventName} (#${passCode})`;

  const htmlContent = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(subject)}</title>
</head>
<body style="margin:0;padding:0;background-color:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0f172a;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#f8fafc;padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background-color:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e2e8f0;box-shadow:0 4px 16px rgba(15,23,42,0.06);">
          <!-- Top Brand Banner -->
          <tr>
            <td style="background:linear-gradient(135deg,#e11d48 0%,#be123c 100%);background-color:#e11d48;padding:20px 24px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                <tr>
                  <td align="left" valign="middle">
                    <span style="display:inline-block;font-size:22px;font-weight:800;letter-spacing:-0.02em;color:#ffffff;">StagePass</span>
                    <div style="font-size:11px;font-weight:600;color:#ffe4e6;margin-top:2px;">LIVE EXPERIENCES &middot; INSTANT PASS</div>
                  </td>
                  <td align="right" valign="middle">
                    <span style="display:inline-block;background-color:#ffffff;color:#0f172a;font-family:monospace;font-size:13px;font-weight:800;letter-spacing:0.06em;padding:7px 14px;border-radius:8px;">#${passCode}</span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Event Header -->
          <tr>
            <td style="padding:24px 24px 18px;border-bottom:1px solid #f1f5f9;">
              <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.08em;color:#e11d48;">${safeEventCode}</div>
              <h1 style="margin:6px 0 0;font-size:22px;line-height:1.25;font-weight:800;color:#0f172a;">${safeEventName}</h1>
            </td>
          </tr>

          <!-- Ticket & Schedule Card -->
          <tr>
            <td style="padding:20px 24px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;">
                <tr>
                  <td style="padding:18px 20px;">
                    <div style="font-size:15px;font-weight:700;color:#e11d48;">${escapeHtml(ticketLabel)}</div>
                    <div style="margin-top:4px;font-size:16px;font-weight:700;color:#0f172a;">Confirmed Entry Pass</div>
                    <ul style="margin:10px 0 0;padding-left:18px;font-size:13px;line-height:1.6;color:#475569;">
                      <li>Instant digital pass &mdash; valid for ${booking.tickets} ${booking.tickets === 1 ? 'attendee' : 'attendees'}</li>
                      <li>Present this QR code or Pass ID <strong>#${passCode}</strong> at the venue entrance</li>
                    </ul>
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-top:16px;padding-top:14px;border-top:1px solid #e2e8f0;">
                      <tr>
                        <td style="font-size:13px;color:#64748b;">
                          Date <strong style="color:#0f172a;margin-left:6px;">${escapeHtml(dateStr)}</strong>
                          <span style="margin:0 10px;color:#cbd5e1;">|</span>
                          Time <strong style="color:#0f172a;margin-left:6px;">${escapeHtml(timeStr)}</strong>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- QR Code Section -->
          <tr>
            <td align="center" style="padding:8px 24px 24px;border-bottom:1px solid #f1f5f9;">
              <div style="font-size:13px;font-weight:600;color:#475569;margin-bottom:14px;">Scan QR code at the venue</div>
              <div style="display:inline-block;padding:14px;background-color:#ffffff;border:1px solid #e2e8f0;border-radius:14px;box-shadow:0 2px 8px rgba(15,23,42,0.05);">
                <img src="${qrImageUrl}" width="180" height="180" alt="StagePass QR Code #${passCode}" style="display:block;border:0;" />
              </div>
              <div style="margin-top:14px;font-size:12px;color:#64748b;">Confirmation code</div>
              <div style="margin-top:2px;font-family:monospace;font-size:15px;font-weight:800;letter-spacing:0.06em;color:#0f172a;">#${passCode}</div>
            </td>
          </tr>

          <!-- Venue & Directions -->
          <tr>
            <td style="padding:20px 24px;border-bottom:1px solid #f1f5f9;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                <tr>
                  <td valign="middle" style="padding-right:12px;">
                    <div style="font-size:12px;font-weight:600;color:#64748b;">Venue</div>
                    <div style="margin-top:4px;font-size:15px;font-weight:700;color:#0f172a;">${safeVenue}</div>
                  </td>
                  <td align="right" valign="middle" style="white-space:nowrap;">
                    <a href="${mapsUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:9px 14px;border:1px solid #cbd5e1;border-radius:10px;background-color:#ffffff;color:#0f172a;font-size:13px;font-weight:700;text-decoration:none;">Get Directions</a>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Purchased By -->
          <tr>
            <td style="padding:18px 24px;border-bottom:1px solid #f1f5f9;">
              <div style="font-size:12px;font-weight:600;color:#64748b;">Purchased by</div>
              <div style="margin-top:4px;font-size:15px;font-weight:700;color:#0f172a;">${safeAttendeeName}</div>
              ${safeAttendeePhone ? `<div style="margin-top:2px;font-size:13px;color:#475569;">${safeAttendeePhone}</div>` : ''}
              ${safeAttendeeEmail ? `<div style="margin-top:2px;font-size:13px;color:#475569;">${safeAttendeeEmail}</div>` : ''}
            </td>
          </tr>

          <!-- Paid Summary -->
          <tr>
            <td style="padding:18px 24px 24px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                <tr>
                  <td align="left">
                    <div style="font-size:12px;font-weight:600;color:#64748b;">Paid</div>
                    <div style="margin-top:4px;font-size:18px;font-weight:800;color:#0f172a;">${escapeHtml(paidStr)}</div>
                  </td>
                  <td align="right" valign="bottom">
                    <div style="font-size:11px;color:#94a3b8;">Booked on ${escapeHtml(bookedAtStr)}</div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`.trim();

  const textContent = `Here are your tickets for ${eventName} (#${passCode})! ${ticketLabel} | Date: ${dateStr} | Time: ${timeStr} | Venue: ${eventVenue} | Paid: ${paidStr} | Attendee: ${attendee?.name ?? 'Guest'}${attendee?.phone ? ` (${attendee.phone})` : ''}. Show QR code (${qrPayload}) or Pass #${passCode} at the venue.`;

  return { subject, htmlContent, textContent };
}
