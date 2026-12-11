import { EventCategory, EventItem } from '../../types/event';
import { CATEGORY_LABELS } from '../../utils/constants';
import { getEventStatus } from '../../utils/eventStatus';
import { formatLocalDateTime, formatPrice } from '../../utils/format';
import { Badge, BadgeVariant } from '../ui/Badge';
import { Button } from '../ui/Button';
import { EventArtwork } from './EventArtwork';

const CATEGORY_BADGE_MAP: Record<EventCategory, BadgeVariant> = {
  concert: 'violet',
  conference: 'sky',
  sports: 'emerald',
  theatre: 'amber',
};

interface EventCardProps {
  event: EventItem;
  onBook: (event: EventItem) => void;
}

export function EventCard({ event, onBook }: EventCardProps) {
  const status = getEventStatus(event);
  const isDisabled = status === 'SOLD_OUT' || status === 'STARTED';

  const statusBadge = (() => {
    switch (status) {
      case 'STARTED':
        return <Badge variant="slate">Started</Badge>;
      case 'SOLD_OUT':
        return <Badge variant="rose">Sold out</Badge>;
      case 'LOW':
        return (
          <Badge variant="amber">
            <span className="h-1.5 w-1.5 rounded-full bg-amber-400 animate-pulse" />
            Only {event.seatsAvailable} left
          </Badge>
        );
      default:
        return <Badge variant="emerald">{event.seatsAvailable} left</Badge>;
    }
  })();

  const disabledReason =
    status === 'SOLD_OUT'
      ? 'This event is sold out'
      : status === 'STARTED'
        ? 'This event has already started'
        : undefined;

  return (
    <article className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-white/10 bg-[#13131A] shadow-lg shadow-black/40 transition-all duration-200 hover:-translate-y-1 hover:border-white/25 hover:shadow-2xl hover:shadow-fuchsia-950/30">
      <div>
        <div className="relative h-44 w-full">
          <EventArtwork category={event.category} className="h-full w-full" />

          <div className="absolute inset-x-4 top-4 flex items-center justify-between gap-2">
            <Badge variant={CATEGORY_BADGE_MAP[event.category]}>
              {CATEGORY_LABELS[event.category]}
            </Badge>
            {statusBadge}
          </div>

          <div className="absolute bottom-3 left-4">
            <span className="rounded-md bg-black/50 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-300 backdrop-blur-sm ring-1 ring-white/10">
              {event.eventCode}
            </span>
          </div>
        </div>

        <div className="px-5 pt-3 pb-4">
          <h3 className="font-display text-lg font-bold tracking-tight text-white transition-colors group-hover:text-fuchsia-300">
            {event.name}
          </h3>

          <dl className="mt-3 space-y-1.5 text-xs text-zinc-400">
            <div className="flex items-center gap-2">
              <dt className="sr-only">Date and time</dt>
              <dd className="font-medium text-zinc-200">{formatLocalDateTime(event.dateTime)}</dd>
            </div>
            <div className="flex items-center gap-2">
              <dt className="sr-only">Venue</dt>
              <dd className="truncate">{event.venue}</dd>
            </div>
          </dl>
        </div>
      </div>

      <div className="flex items-center justify-between border-t border-white/10 bg-white/[0.02] px-5 py-4">
        <div>
          <p className="text-[11px] uppercase tracking-wider text-zinc-500">From</p>
          <p className="font-display text-lg font-extrabold text-white">
            {formatPrice(event.ticketPrice)}
          </p>
        </div>

        <Button
          variant="primary"
          size="sm"
          disabled={isDisabled}
          title={disabledReason}
          aria-label={disabledReason ? `Book (${disabledReason})` : `Book ${event.name}`}
          onClick={() => onBook(event)}
        >
          {status === 'SOLD_OUT' ? 'Sold out' : status === 'STARTED' ? 'Started' : 'Book'}
        </Button>
      </div>
    </article>
  );
}
