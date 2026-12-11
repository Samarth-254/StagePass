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
      className={`relative flex flex-col justify-between overflow-hidden rounded-2xl border bg-[#13131A] shadow-lg shadow-black/40 sm:flex-row sm:items-stretch ${
        isCancelled ? 'border-white/5 opacity-60' : 'border-white/10 hover:border-white/20'
      }`}
    >
      <div className="flex-1 p-6">
        <div className="flex flex-wrap items-center gap-2.5">
          <Badge variant={isCancelled ? 'slate' : 'emerald'}>
            {isCancelled ? 'Cancelled' : 'Confirmed Pass'}
          </Badge>
          {booking.event && (
            <span className="rounded-md bg-white/5 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-400 ring-1 ring-white/10">
              {booking.event.eventCode}
            </span>
          )}
        </div>

        <h3 className="mt-3 font-display text-lg font-bold text-white">
          {booking.event ? booking.event.name : `Event ${booking.eventId}`}
        </h3>

        {booking.event && (
          <p className="mt-1 text-sm text-zinc-300">
            {booking.event.venue} &middot; {formatLocalDateTime(booking.event.dateTime)}
          </p>
        )}

        <p className="mt-3 text-xs text-zinc-500">
          Booked {formatLocalDateTime(booking.bookedAt)} &middot;{' '}
          <span className="font-semibold text-zinc-300">
            {booking.tickets} {booking.tickets === 1 ? 'ticket' : 'tickets'}
          </span>
        </p>
      </div>

      <div className="flex items-center justify-between gap-5 border-t border-dashed border-white/15 bg-white/[0.02] px-6 py-5 sm:w-56 sm:flex-col sm:items-end sm:justify-center sm:border-t-0 sm:border-l">
        <div className="text-left sm:text-right">
          <p className="text-[11px] uppercase tracking-wider text-zinc-500">Total paid</p>
          <p className="font-display text-xl font-extrabold text-white">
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
