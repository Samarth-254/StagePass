import { EventCategory, EventItem } from '../../types/event';
import { CATEGORY_LABELS } from '../../utils/constants';
import { getEventStatus } from '../../utils/eventStatus';
import { formatLocalDateTime, formatPrice } from '../../utils/format';
import { Badge, BadgeVariant } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';
import { EventArtwork } from './EventArtwork';

const CATEGORY_BADGE_MAP: Record<EventCategory, BadgeVariant> = {
  concert: 'rose',
  conference: 'sky',
  sports: 'emerald',
  theatre: 'amber',
};

interface EventDetailModalProps {
  event: EventItem | null;
  isOpen: boolean;
  onClose: () => void;
  onBook: (event: EventItem) => void;
}

export function EventDetailModal({ event, isOpen, onClose, onBook }: EventDetailModalProps) {
  if (!event) {
    return null;
  }

  const status = getEventStatus(event);
  const isDisabled = status === 'SOLD_OUT' || status === 'STARTED';
  const pctAvailable =
    event.totalSeats > 0 ? Math.round((event.seatsAvailable / event.totalSeats) * 100) : 0;

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={event.name} maxWidthClass="max-w-2xl">
      <div className="max-h-[75vh] space-y-5 overflow-y-auto pr-1">
        <div className="relative h-56 w-full overflow-hidden rounded-2xl">
          <EventArtwork
            category={event.category}
            imageUrl={event.imageUrl}
            alt={event.name}
            className="h-full w-full"
          />
          <div className="absolute left-3 top-3 flex flex-wrap gap-2">
            <Badge variant={CATEGORY_BADGE_MAP[event.category]}>
              {CATEGORY_LABELS[event.category]}
            </Badge>
            {status === 'LOW' && (
              <Badge variant="amber">Only {event.seatsAvailable} seats left</Badge>
            )}
            {status === 'SOLD_OUT' && <Badge variant="rose">Sold out</Badge>}
            {status === 'STARTED' && <Badge variant="slate">Started</Badge>}
          </div>
          <div className="absolute bottom-3 left-3">
            <span className="rounded-lg bg-slate-950/75 px-2.5 py-1 text-xs font-bold uppercase tracking-wider text-white backdrop-blur-xs">
              {event.eventCode}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Date &amp; Time
            </p>
            <p className="mt-1 text-sm font-semibold text-slate-900">
              {formatLocalDateTime(event.dateTime)}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Venue</p>
            <p className="mt-1 text-sm font-semibold text-slate-900">{event.venue}</p>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <h4 className="font-display text-sm font-bold text-slate-900">About this event</h4>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
            {event.description ||
              `Join us live at ${event.venue} for ${event.name}. Instant digital pass issued upon confirmation.`}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-700">
            <span>Seat availability</span>
            <span>
              {event.seatsAvailable} of {event.totalSeats} seats left
            </span>
          </div>
          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200">
            <div
              className={`h-full rounded-full ${
                status === 'SOLD_OUT'
                  ? 'bg-slate-400'
                  : status === 'LOW'
                    ? 'bg-amber-500'
                    : 'bg-emerald-500'
              }`}
              style={{ width: `${pctAvailable}%` }}
            />
          </div>
          <ul className="mt-3 grid grid-cols-1 gap-1.5 text-xs text-slate-500 sm:grid-cols-2">
            <li>• Instant pass confirmation</li>
            <li>• Cancellable before event start</li>
          </ul>
        </div>

        <div className="flex items-center justify-between border-t border-slate-100 pt-4">
          <div>
            <p className="text-xs font-medium text-slate-500">Ticket price</p>
            <p className="font-display text-2xl font-extrabold text-slate-900">
              {formatPrice(event.ticketPrice)}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Button variant="secondary" onClick={onClose}>
              Close
            </Button>
            <Button
              variant="primary"
              disabled={isDisabled}
              onClick={() => {
                onClose();
                onBook(event);
              }}
            >
              {status === 'SOLD_OUT'
                ? 'Sold out'
                : status === 'STARTED'
                  ? 'Started'
                  : 'Book Tickets'}
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
