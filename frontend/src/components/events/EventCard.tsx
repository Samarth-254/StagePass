import { EventCategory, EventItem } from '../../types/event';
import { CATEGORY_LABELS } from '../../utils/constants';
import { getEventStatus } from '../../utils/eventStatus';
import { formatLocalDateTime, formatPrice } from '../../utils/format';
import { Badge, BadgeVariant } from '../ui/Badge';
import { Button } from '../ui/Button';
import { EventArtwork } from './EventArtwork';

const CATEGORY_BADGE_MAP: Record<EventCategory, BadgeVariant> = {
  concert: 'rose',
  conference: 'sky',
  sports: 'emerald',
  theatre: 'amber',
};

interface EventCardProps {
  event: EventItem;
  onSelect: (event: EventItem) => void;
  onBook: (event: EventItem) => void;
}

export function EventCard({ event, onSelect, onBook }: EventCardProps) {
  const status = getEventStatus(event);
  const isDisabled = status === 'SOLD_OUT' || status === 'STARTED';

  const urgencyOverlay = (() => {
    if (status === 'SOLD_OUT') {
      return (
        <span className="rounded-full bg-slate-900/90 px-2.5 py-0.5 text-[11px] font-bold text-white">
          Sold out
        </span>
      );
    }
    if (status === 'STARTED') {
      return (
        <span className="rounded-full bg-slate-800/90 px-2.5 py-0.5 text-[11px] font-bold text-slate-200">
          Started
        </span>
      );
    }
    if (status === 'LOW') {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-amber-400 px-2.5 py-0.5 text-[11px] font-bold text-slate-950 shadow-xs">
          <span className="h-1.5 w-1.5 rounded-full bg-red-600 animate-pulse" />
          Only {event.seatsAvailable} left
        </span>
      );
    }
    return null;
  })();

  const disabledReason =
    status === 'SOLD_OUT'
      ? 'This event is sold out'
      : status === 'STARTED'
        ? 'This event has already started'
        : undefined;

  return (
    <article
      onClick={() => onSelect(event)}
      className={`group relative flex cursor-pointer flex-col justify-between overflow-hidden rounded-2xl bg-white ring-1 ring-slate-200/90 shadow-xs transition-all duration-200 hover:-translate-y-1 hover:shadow-lg ${
        status === 'SOLD_OUT' ? 'grayscale-[40%]' : ''
      }`}
    >
      {status === 'SOLD_OUT' && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-slate-900/35 backdrop-blur-[1px]"
        >
          <span className="-rotate-6 rounded-xl border-2 border-white/90 bg-red-600/95 px-5 py-2 font-display text-base font-extrabold uppercase tracking-[0.2em] text-white shadow-xl">
            Sold Out
          </span>
        </div>
      )}

      <div>
        <div className="relative h-48 w-full overflow-hidden">
          <EventArtwork
            category={event.category}
            imageUrl={event.imageUrl}
            alt={event.name}
            className="h-full w-full"
          />

          {urgencyOverlay && <div className="absolute left-3 top-3">{urgencyOverlay}</div>}

          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/90 via-slate-950/60 to-transparent px-3.5 pt-6 pb-2.5 text-white">
            <p className="text-xs font-semibold tracking-wide">
              {formatLocalDateTime(event.dateTime)}
            </p>
          </div>
        </div>

        <div className="px-4 pt-3.5 pb-3">
          <div className="flex items-center justify-between gap-2">
            <Badge variant={CATEGORY_BADGE_MAP[event.category]}>
              {CATEGORY_LABELS[event.category]}
            </Badge>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              {event.seatsAvailable} left
            </span>
          </div>

          <h3 className="mt-2 font-display text-base font-bold leading-snug text-slate-900 transition-colors group-hover:text-rose-600">
            {event.name}
          </h3>
          <p className="mt-1 truncate text-xs font-medium text-slate-500">{event.venue}</p>
        </div>
      </div>

      <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3">
        <p className="font-display text-base font-extrabold text-slate-900">
          {formatPrice(event.ticketPrice)}
        </p>

        <Button
          variant="primary"
          size="sm"
          disabled={isDisabled}
          title={disabledReason}
          aria-label={disabledReason ? `Book (${disabledReason})` : `Book ${event.name}`}
          onClick={(e) => {
            e.stopPropagation();
            onBook(event);
          }}
        >
          {status === 'SOLD_OUT' ? 'Sold out' : status === 'STARTED' ? 'Started' : 'Book'}
        </Button>
      </div>
    </article>
  );
}
