import { BookingItem } from '../../types/booking';
import { BookingCard } from './BookingCard';

interface BookingListProps {
  bookings: BookingItem[];
  onSelect: (booking: BookingItem) => void;
  onCancel: (booking: BookingItem) => void;
}

export function BookingList({ bookings, onSelect, onCancel }: BookingListProps) {
  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
      {bookings.map((booking) => (
        <BookingCard
          key={booking.id}
          booking={booking}
          onSelect={onSelect}
          onCancel={onCancel}
        />
      ))}
    </div>
  );
}
