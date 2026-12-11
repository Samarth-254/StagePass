import { EventCategory, EventItem } from '../../types/event';
import { CATEGORY_LABELS } from '../../utils/constants';
import { getEventStatus } from '../../utils/eventStatus';
import { formatLocalDateTime, formatPrice } from '../../utils/format';
import { Badge, BadgeVariant } from '../ui/Badge';
import { Button } from '../ui/Button';

const CATEGORY_BADGE_MAP: Record<EventCategory, BadgeVariant> = {
  concert: 'violet',
  conference: 'indigo',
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
        return <Badge variant="amber">Only {event.seatsAvailable} left</Badge>;
      default:
        return <Badge variant="emerald">{event.seatsAvailable} seats left</Badge>;
    }
  })();

  const disabledReason =
    status === 'SOLD_OUT'
      ? 'This event is sold out'
      : status === 'STARTED'
        ? 'This event has already started'
        : undefined;

  return (
    <article className="group flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Badge variant={CATEGORY_BADGE_MAP[event.category]}>
            {CATEGORY_LABELS[event.category]}
          </Badge>
          {statusBadge}
        </div>

        <h3 className="mt-4 text-lg font-bold tracking-tight text-slate-900 group-hover:text-indigo-600 transition-colors">
          {event.name}
        </h3>
        <p className="mt-1 text-xs font-medium uppercase tracking-wider text-slate-400">
          {event.eventCode}
        </p>

        <dl className="mt-4 space-y-1.5 text-sm text-slate-600">
          <div className="flex items-start gap-2">
            <dt className="sr-only">Date and time</dt>
            <dd className="font-medium text-slate-700">{formatLocalDateTime(event.dateTime)}</dd>
          </div>
          <div className="flex items-start gap-2">
            <dt className="sr-only">Venue</dt>
            <dd>{event.venue}</dd>
          </div>
        </dl>
      </div>

      <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-4">
        <div>
          <p className="text-xs text-slate-400">Price per ticket</p>
          <p className="text-lg font-bold text-slate-900">{formatPrice(event.ticketPrice)}</p>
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
