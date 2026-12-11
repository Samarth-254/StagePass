import { BookingItem } from '../../types/booking';
import { formatLocalDateTime, formatPrice } from '../../utils/format';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';

interface BookingCardProps {
  booking: BookingItem;
  onCancel: (booking: BookingItem) => void;
}

export function BookingCard({ booking, onCancel }: BookingCardProps) {
  const isCancelled = booking.status === 'cancelled';

  return (
    <article
      className={`relative flex flex-col justify-between overflow-hidden rounded-2xl bg-white ring-1 shadow-xs sm:flex-row sm:items-stretch ${
        isCancelled
          ? 'ring-slate-200/70 opacity-65'
          : 'ring-slate-200 hover:shadow-md transition-shadow'
      }`}
    >
      <div
        aria-hidden="true"
        className={`w-full h-1.5 sm:h-auto sm:w-2 shrink-0 ${
          isCancelled ? 'bg-slate-300' : 'bg-emerald-500'
        }`}
      />

      <div className="flex-1 p-5 sm:p-6">
        <div className="flex flex-wrap items-center gap-2.5">
          <Badge variant={isCancelled ? 'slate' : 'emerald'}>
            {isCancelled ? 'Cancelled' : 'Confirmed'}
          </Badge>
          {booking.event && (
            <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
              {booking.event.eventCode}
            </span>
          )}
        </div>

        <h3 className="mt-2.5 font-display text-lg font-bold text-slate-900">
          {booking.event ? booking.event.name : `Event ${booking.eventId}`}
        </h3>

        {booking.event && (
          <p className="mt-1 text-sm text-slate-600">
            {booking.event.venue} &middot; {formatLocalDateTime(booking.event.dateTime)}
          </p>
        )}

        <p className="mt-3 text-xs text-slate-500">
          Booked {formatLocalDateTime(booking.bookedAt)} &middot;{' '}
          <span className="font-semibold text-slate-700">
            {booking.tickets} {booking.tickets === 1 ? 'ticket' : 'tickets'}
          </span>
        </p>
      </div>

      <div className="flex items-center justify-between gap-4 border-t border-dashed border-slate-200 bg-slate-50/70 px-5 py-4 sm:w-56 sm:flex-col sm:items-end sm:justify-center sm:border-t-0 sm:border-l">
        <div className="text-left sm:text-right">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Total paid
          </p>
          <p className="font-display text-xl font-extrabold text-slate-900">
            {formatPrice(booking.totalPrice)}
          </p>
        </div>

        {booking.canCancel === true && (
          <Button variant="secondary" size="sm" onClick={() => onCancel(booking)}>
            Cancel booking
          </Button>
        )}
      </div>
    </article>
  );
}
