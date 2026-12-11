import { EventItem } from '../../types/event';
import { EventCard } from './EventCard';

interface EventGridProps {
  events: EventItem[];
  onSelect: (event: EventItem) => void;
  onBook: (event: EventItem) => void;
}

export function EventGrid({ events, onSelect, onBook }: EventGridProps) {
  return (
    <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
      {events.map((event) => (
        <EventCard key={event.id} event={event} onSelect={onSelect} onBook={onBook} />
      ))}
    </div>
  );
}
