import { BookingItem } from '../../types/booking';
import { formatLocalDateTime, formatPrice } from '../../utils/format';
import { downloadBookingIcs } from '../../utils/icsExport';
import { downloadBookingPdfTicket } from '../../utils/pdfTicket';
import { EventArtwork } from '../events/EventArtwork';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';
import { QrCodeCanvas } from '../ui/QrCodeCanvas';

interface BookingDetailModalProps {
  booking: BookingItem | null;
  isOpen: boolean;
  onClose: () => void;
  onCancel: (booking: BookingItem) => void;
}

export function BookingDetailModal({
  booking,
  isOpen,
  onClose,
  onCancel,
}: BookingDetailModalProps) {
  if (!booking) {
    return null;
  }

  const isCancelled = booking.status === 'cancelled';
  const passCode = booking.id.slice(0, 8).toUpperCase();

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={booking.event?.name ?? 'Booking Details'}
      maxWidthClass="max-w-xl"
    >
      <div className="max-h-[75vh] space-y-5 overflow-y-auto pr-1">
        <div className="relative h-44 w-full overflow-hidden rounded-2xl">
          <EventArtwork
            category="concert"
            imageUrl={booking.event?.imageUrl}
            alt={booking.event?.name ?? 'Booked event'}
            className="h-full w-full"
          />
          <div className="absolute left-3 top-3 flex items-center gap-2">
            <Badge variant={isCancelled ? 'slate' : 'emerald'}>
              {isCancelled ? 'Cancelled' : 'Confirmed Pass'}
            </Badge>
            <span className="rounded-lg bg-slate-950/75 px-2.5 py-1 text-xs font-bold uppercase tracking-wider text-white">
              #{passCode}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Event Date &amp; Time
            </p>
            <p className="mt-1 text-sm font-semibold text-slate-900">
              {booking.event ? formatLocalDateTime(booking.event.dateTime) : '—'}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Venue</p>
            <p className="mt-1 text-sm font-semibold text-slate-900">
              {booking.event?.venue ?? '—'}
            </p>
          </div>
        </div>

        {booking.event?.description && (
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <h4 className="font-display text-sm font-bold text-slate-900">Event Info</h4>
            <p className="mt-1 text-sm leading-relaxed text-slate-600">
              {booking.event.description}
            </p>
          </div>
        )}

        {!isCancelled && (
          <div className="flex items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-rose-600">
                E-Ticket QR Pass
              </p>
              <p className="mt-1 text-sm font-semibold text-slate-900">Pass #{passCode}</p>
              <p className="mt-0.5 text-xs text-slate-500">
                Show this QR code at the entrance for instant check-in.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => downloadBookingPdfTicket(booking)}
                >
                  Download PDF
                </Button>
                <Button variant="secondary" size="sm" onClick={() => downloadBookingIcs(booking)}>
                  Add to Calendar
                </Button>
              </div>
            </div>
            <QrCodeCanvas value={`STAGEPASS:${booking.id}`} size={112} />
          </div>
        )}

        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
          <h4 className="font-display text-sm font-bold text-slate-900">Booking Summary</h4>
          <dl className="mt-3 space-y-2 text-sm">
            <div className="flex justify-between">
              <dt className="text-slate-500">Event code</dt>
              <dd className="font-semibold text-slate-900">{booking.event?.eventCode ?? '—'}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500">Tickets</dt>
              <dd className="font-semibold text-slate-900">
                {booking.tickets} {booking.tickets === 1 ? 'seat' : 'seats'}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500">Booked on</dt>
              <dd className="font-medium text-slate-700">
                {formatLocalDateTime(booking.bookedAt)}
              </dd>
            </div>
            {booking.cancelledAt && (
              <div className="flex justify-between">
                <dt className="text-slate-500">Cancelled on</dt>
                <dd className="font-medium text-red-600">
                  {formatLocalDateTime(booking.cancelledAt)}
                </dd>
              </div>
            )}
            <div className="flex justify-between border-t border-slate-200 pt-2.5">
              <dt className="font-semibold text-slate-900">Total paid</dt>
              <dd className="font-display text-lg font-extrabold text-slate-900">
                {formatPrice(booking.totalPrice)}
              </dd>
            </div>
          </dl>
        </div>

        <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={onClose}>
            Close
          </Button>
          {booking.canCancel === true && (
            <Button
              variant="danger"
              onClick={() => {
                onClose();
                onCancel(booking);
              }}
            >
              Cancel booking
            </Button>
          )}
        </div>
      </div>
    </Modal>
  );
}
