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
      className={`flex flex-col justify-between gap-4 rounded-2xl border bg-white p-6 shadow-sm sm:flex-row sm:items-center ${
        isCancelled ? 'border-slate-200/70 bg-slate-50/70 opacity-75' : 'border-slate-200/80'
      }`}
    >
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center gap-2.5">
          <Badge variant={isCancelled ? 'slate' : 'emerald'}>
            {isCancelled ? 'Cancelled' : 'Confirmed'}
          </Badge>
          {booking.event && (
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              {booking.event.eventCode}
            </span>
          )}
        </div>

        <h3 className="text-base font-bold text-slate-900">
          {booking.event ? booking.event.name : `Event ${booking.eventId}`}
        </h3>

        {booking.event && (
          <p className="text-sm text-slate-600">
            {booking.event.venue} &middot; {formatLocalDateTime(booking.event.dateTime)}
          </p>
        )}

        <p className="text-xs text-slate-500">
          Booked on {formatLocalDateTime(booking.bookedAt)} &middot; {booking.tickets}{' '}
          {booking.tickets === 1 ? 'ticket' : 'tickets'}
        </p>
      </div>

      <div className="flex items-center justify-between gap-4 border-t border-slate-100 pt-4 sm:border-t-0 sm:pt-0">
        <div className="text-left sm:text-right">
          <p className="text-xs text-slate-400">Total paid</p>
          <p className="text-lg font-bold text-slate-900">{formatPrice(booking.totalPrice)}</p>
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
