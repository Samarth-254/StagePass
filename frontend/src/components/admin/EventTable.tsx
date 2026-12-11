import { EventItem } from '../../types/event';
import { CATEGORY_LABELS } from '../../utils/constants';
import { formatLocalDateTime, formatPrice } from '../../utils/format';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';

interface EventTableProps {
  events: EventItem[];
  onEdit: (event: EventItem) => void;
  onAddSeats: (event: EventItem) => void;
  onDelete: (event: EventItem) => void;
}

export function EventTable({ events, onEdit, onAddSeats, onDelete }: EventTableProps) {
  return (
    <div className="overflow-x-auto rounded-2xl border border-slate-200/80 bg-white shadow-sm">
      <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
        <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
          <tr>
            <th className="px-5 py-3.5">Event</th>
            <th className="px-5 py-3.5">Category</th>
            <th className="px-5 py-3.5">Date</th>
            <th className="px-5 py-3.5">Price</th>
            <th className="px-5 py-3.5">Seats</th>
            <th className="px-5 py-3.5 text-right">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 bg-white">
          {events.map((event) => (
            <tr key={event.id} className="hover:bg-slate-50/70">
              <td className="px-5 py-4">
                <p className="font-semibold text-slate-900">{event.name}</p>
                <p className="text-xs text-slate-500">
                  {event.eventCode} &middot; {event.venue}
                </p>
              </td>
              <td className="px-5 py-4">
                <Badge variant="indigo">{CATEGORY_LABELS[event.category]}</Badge>
              </td>
              <td className="px-5 py-4 whitespace-nowrap text-slate-600">
                {formatLocalDateTime(event.dateTime)}
              </td>
              <td className="px-5 py-4 whitespace-nowrap font-medium text-slate-900">
                {formatPrice(event.ticketPrice)}
              </td>
              <td className="px-5 py-4 whitespace-nowrap text-slate-600">
                {event.seatsAvailable} / {event.totalSeats}
              </td>
              <td className="px-5 py-4 whitespace-nowrap text-right">
                <div className="inline-flex items-center gap-2">
                  <Button variant="secondary" size="sm" onClick={() => onEdit(event)}>
                    Edit
                  </Button>
                  <Button variant="secondary" size="sm" onClick={() => onAddSeats(event)}>
                    Add seats
                  </Button>
                  <Button variant="danger" size="sm" onClick={() => onDelete(event)}>
                    Delete
                  </Button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
