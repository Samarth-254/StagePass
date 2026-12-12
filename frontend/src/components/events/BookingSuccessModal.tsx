import { BookingItem } from '../../types/booking';
import { formatLocalDateTime, formatPrice } from '../../utils/format';
import { downloadBookingIcs } from '../../utils/icsExport';
import { downloadBookingPdfTicket } from '../../utils/pdfTicket';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';
import { QrCodeCanvas } from '../ui/QrCodeCanvas';
import { AttendeeDetails } from './BookModal';

interface BookingSuccessModalProps {
  booking: BookingItem | null;
  attendee: AttendeeDetails | null;
  isOpen: boolean;
  onClose: () => void;
  onViewBookings: () => void;
}

export function BookingSuccessModal({
  booking,
  attendee,
  isOpen,
  onClose,
  onViewBookings,
}: BookingSuccessModalProps) {
  if (!booking) {
    return null;
  }

  const passCode = booking.id.slice(0, 8).toUpperCase();

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Booking Confirmed" maxWidthClass="max-w-md">
      <div className="space-y-5 text-center">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-3xl text-emerald-600 ring-8 ring-emerald-50">
          ✓
        </div>

        <div>
          <h3 className="font-display text-2xl font-extrabold text-slate-900">
            Thank you for your booking!
          </h3>
          <p className="mt-1.5 text-sm text-slate-500">
            Your seats are locked in. Pass{' '}
            <span className="font-bold text-slate-800">#{passCode}</span> is ready in My Bookings.
          </p>
        </div>

        <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-left sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-bold uppercase tracking-wider text-rose-600">
              {booking.event?.eventCode}
            </p>
            <p className="mt-0.5 font-display text-base font-bold text-slate-900">
              {booking.event?.name}
            </p>
            {booking.event && (
              <p className="mt-1 text-xs text-slate-600">
                {booking.event.venue} &middot; {formatLocalDateTime(booking.event.dateTime)}
              </p>
            )}
          </div>
          <div className="flex shrink-0 flex-col items-center">
            <QrCodeCanvas value={`STAGEPASS:${booking.id}`} size={96} />
            <span className="mt-1 text-[10px] font-semibold text-slate-500">
              Scan at venue
            </span>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 text-left">
          <dl className="space-y-1.5 text-xs">
            {attendee && (
              <>
                <div className="flex justify-between">
                  <dt className="text-slate-500">Attendee</dt>
                  <dd className="font-semibold text-slate-900">{attendee.name}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-500">Contact</dt>
                  <dd className="font-medium text-slate-700">
                    {attendee.email} &middot; {attendee.phone}
                  </dd>
                </div>
              </>
            )}
            <div className="flex justify-between">
              <dt className="text-slate-500">Tickets</dt>
              <dd className="font-semibold text-slate-900">
                {booking.tickets} {booking.tickets === 1 ? 'seat' : 'seats'}
              </dd>
            </div>
            <div className="flex justify-between pt-1">
              <dt className="font-semibold text-slate-900">Total paid</dt>
              <dd className="font-display text-base font-extrabold text-slate-900">
                {formatPrice(booking.totalPrice)}
              </dd>
            </div>
          </dl>
        </div>

        <div className="flex flex-wrap justify-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => downloadBookingPdfTicket(booking, attendee?.name)}
          >
            Download Ticket (PDF)
          </Button>
          <Button variant="secondary" size="sm" onClick={() => downloadBookingIcs(booking)}>
            Add to Calendar (.ics)
          </Button>
        </div>

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-center">
          <Button variant="secondary" onClick={onClose}>
            Explore more events
          </Button>
          <Button variant="primary" onClick={onViewBookings}>
            View My Bookings
          </Button>
        </div>
      </div>
    </Modal>
  );
}
