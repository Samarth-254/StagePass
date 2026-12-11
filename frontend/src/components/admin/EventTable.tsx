import { EventCategory, EventItem } from '../../types/event';
import { CATEGORY_LABELS } from '../../utils/constants';
import { formatLocalDateTime, formatPrice } from '../../utils/format';
import { EventArtwork } from '../events/EventArtwork';
import { Badge, BadgeVariant } from '../ui/Badge';
import { Button } from '../ui/Button';

const CATEGORY_BADGE_MAP: Record<EventCategory, BadgeVariant> = {
  concert: 'rose',
  conference: 'sky',
  sports: 'emerald',
  theatre: 'amber',
};

interface EventTableProps {
  events: EventItem[];
  onViewAttendees: (event: EventItem) => void;
  onEdit: (event: EventItem) => void;
  onAddSeats: (event: EventItem) => void;
  onDelete: (event: EventItem) => void;
}

export function EventTable({
  events,
  onViewAttendees,
  onEdit,
  onAddSeats,
  onDelete,
}: EventTableProps) {
  return (
    <div className="overflow-x-auto rounded-2xl bg-white ring-1 ring-slate-200/90 shadow-xs">
      <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
        <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
          <tr>
            <th className="px-5 py-4">Event</th>
            <th className="px-5 py-4">Category</th>
            <th className="px-5 py-4">Date</th>
            <th className="px-5 py-4">Price</th>
            <th className="px-5 py-4">Availability</th>
            <th className="px-5 py-4 text-right">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 bg-white">
          {events.map((event) => {
            const pct =
              event.totalSeats > 0
                ? Math.round((event.seatsAvailable / event.totalSeats) * 100)
                : 0;
            return (
              <tr key={event.id} className="transition-colors hover:bg-slate-50/80">
                <td className="px-5 py-4">
                  <div className="flex items-center gap-3">
                    <div className="h-11 w-14 shrink-0 overflow-hidden rounded-lg ring-1 ring-slate-200">
                      <EventArtwork
                        category={event.category}
                        imageUrl={event.imageUrl}
                        alt={event.name}
                        className="h-full w-full"
                      />
                    </div>
                    <div>
                      <p className="font-semibold text-slate-900">{event.name}</p>
                      <p className="text-xs text-slate-500">
                        {event.eventCode} &middot; {event.venue}
                      </p>
                    </div>
                  </div>
                </td>
                <td className="px-5 py-4">
                  <Badge variant={CATEGORY_BADGE_MAP[event.category]}>
                    {CATEGORY_LABELS[event.category]}
                  </Badge>
                </td>
                <td className="px-5 py-4 whitespace-nowrap text-slate-600">
                  {formatLocalDateTime(event.dateTime)}
                </td>
                <td className="px-5 py-4 whitespace-nowrap font-semibold text-slate-900">
                  {formatPrice(event.ticketPrice)}
                </td>
                <td className="px-5 py-4 whitespace-nowrap">
                  <div className="w-28 space-y-1">
                    <div className="flex justify-between text-xs font-medium text-slate-700">
                      <span>{event.seatsAvailable}</span>
                      <span className="text-slate-400">/ {event.totalSeats}</span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-rose-600"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                </td>
                <td className="px-5 py-4 whitespace-nowrap text-right">
                  <div className="inline-flex items-center gap-2">
                    <Button variant="secondary" size="sm" onClick={() => onViewAttendees(event)}>
                      Attendees
                    </Button>
                    <Button variant="secondary" size="sm" onClick={() => onEdit(event)}>
                      Edit
                    </Button>
                    <Button variant="secondary" size="sm" onClick={() => onAddSeats(event)}>
                      + Seats
                    </Button>
                    <Button variant="danger" size="sm" onClick={() => onDelete(event)}>
                      Delete
                    </Button>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
