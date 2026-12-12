import { BookingItem } from '../../types/booking';
import { formatLocalDateTime, formatPrice } from '../../utils/format';
import { downloadBookingIcs } from '../../utils/icsExport';
import { downloadBookingPdfTicket } from '../../utils/pdfTicket';
import { EventArtwork } from '../events/EventArtwork';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';

interface BookingCardProps {
  booking: BookingItem;
  onSelect?: (booking: BookingItem) => void;
  onCancel: (booking: BookingItem) => void;
}

export function BookingCard({ booking, onSelect, onCancel }: BookingCardProps) {
  const isCancelled = booking.status === 'cancelled';

  return (
    <article
      onClick={() => onSelect?.(booking)}
      className={`group relative flex flex-col overflow-hidden rounded-2xl ring-1 shadow-xs transition-all duration-200 sm:flex-row ${
        onSelect ? 'cursor-pointer' : ''
      } ${
        isCancelled
          ? 'bg-slate-50/80 ring-red-200/80 grayscale-[45%] hover:bg-slate-50'
          : 'bg-white ring-slate-200 hover:-translate-y-0.5 hover:shadow-md'
      }`}
    >
      <div className="relative h-36 w-full shrink-0 sm:h-auto sm:w-40">
        <EventArtwork
          category="concert"
          imageUrl={booking.event?.imageUrl}
          alt={booking.event?.name ?? 'Event'}
          className="h-full w-full"
        />
        {isCancelled ? (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-slate-900/45 backdrop-blur-[1px]">
            <span className="-rotate-6 rounded-lg border-2 border-white/90 bg-red-600/95 px-3 py-1 font-display text-xs font-extrabold uppercase tracking-[0.18em] text-white shadow-lg">
              Cancelled
            </span>
          </div>
        ) : (
          <div className="absolute left-3 top-3">
            <Badge variant="emerald">Confirmed</Badge>
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col justify-between p-5">
        <div>
          <div className="flex items-center justify-between gap-2">
            {booking.event && (
              <span className="text-[11px] font-bold uppercase tracking-wider text-rose-600">
                {booking.event.eventCode}
              </span>
            )}
            <span className="text-xs font-semibold text-slate-400">
              {booking.tickets} {booking.tickets === 1 ? 'ticket' : 'tickets'}
            </span>
          </div>

          <h3
            className={`mt-1 font-display text-base font-bold transition-colors ${
              isCancelled
                ? 'text-slate-500 line-through decoration-red-400/70'
                : 'text-slate-900 group-hover:text-rose-600'
            }`}
          >
            {booking.event ? booking.event.name : `Event ${booking.eventId}`}
          </h3>

          {booking.event && (
            <p className="mt-1 text-xs font-medium text-slate-600">
              {formatLocalDateTime(booking.event.dateTime)} &middot; {booking.event.venue}
            </p>
          )}
          {isCancelled && booking.cancelledAt && (
            <p className="mt-1 text-[11px] font-semibold text-red-600">
              Cancelled on {formatLocalDateTime(booking.cancelledAt)}
            </p>
          )}
        </div>

        <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
          <div>
            <p className="text-[11px] font-medium text-slate-400">Total paid</p>
            <p
              className={`font-display text-base font-extrabold ${
                isCancelled ? 'text-slate-400 line-through' : 'text-slate-900'
              }`}
            >
              {formatPrice(booking.totalPrice)}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!isCancelled && (
              <>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={(e) => {
                    e.stopPropagation();
                    downloadBookingPdfTicket(booking);
                  }}
                >
                  Download PDF
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={(e) => {
                    e.stopPropagation();
                    downloadBookingIcs(booking);
                  }}
                >
                  Calendar
                </Button>
              </>
            )}
            {booking.canCancel === true && (
              <Button
                variant="secondary"
                size="sm"
                onClick={(e) => {
                  e.stopPropagation();
                  onCancel(booking);
                }}
              >
                Cancel booking
              </Button>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
