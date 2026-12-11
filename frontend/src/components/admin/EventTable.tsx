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
    <div className="overflow-x-auto rounded-2xl border border-white/10 bg-[#13131A] shadow-xl shadow-black/40">
      <table className="min-w-full divide-y divide-white/10 text-left text-sm">
        <thead className="bg-white/[0.03] text-xs font-semibold uppercase tracking-wider text-zinc-400">
          <tr>
            <th className="px-5 py-4">Event</th>
            <th className="px-5 py-4">Category</th>
            <th className="px-5 py-4">Date</th>
            <th className="px-5 py-4">Price</th>
            <th className="px-5 py-4">Capacity</th>
            <th className="px-5 py-4 text-right">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-white/5">
          {events.map((event) => {
            const pct = event.totalSeats > 0 ? Math.round((event.seatsAvailable / event.totalSeats) * 100) : 0;
            return (
              <tr key={event.id} className="transition-colors hover:bg-white/[0.03]">
                <td className="px-5 py-4">
                  <p className="font-semibold text-white">{event.name}</p>
                  <p className="text-xs text-zinc-400">
                    {event.eventCode} &middot; {event.venue}
                  </p>
                </td>
                <td className="px-5 py-4">
                  <Badge variant="violet">{CATEGORY_LABELS[event.category]}</Badge>
                </td>
                <td className="px-5 py-4 whitespace-nowrap text-zinc-300">
                  {formatLocalDateTime(event.dateTime)}
                </td>
                <td className="px-5 py-4 whitespace-nowrap font-semibold text-white">
                  {formatPrice(event.ticketPrice)}
                </td>
                <td className="px-5 py-4 whitespace-nowrap">
                  <div className="w-28 space-y-1">
                    <div className="flex justify-between text-xs text-zinc-300">
                      <span>{event.seatsAvailable}</span>
                      <span className="text-zinc-500">/ {event.totalSeats}</span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-violet-500 to-fuchsia-500"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                </td>
                <td className="px-5 py-4 whitespace-nowrap text-right">
                  <div className="inline-flex items-center gap-2">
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
