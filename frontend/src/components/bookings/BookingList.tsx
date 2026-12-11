import { BookingItem } from '../../types/booking';
import { BookingCard } from './BookingCard';

interface BookingListProps {
  bookings: BookingItem[];
  onCancel: (booking: BookingItem) => void;
}

export function BookingList({ bookings, onCancel }: BookingListProps) {
  return (
    <div className="space-y-4">
      {bookings.map((booking) => (
        <BookingCard key={booking.id} booking={booking} onCancel={onCancel} />
      ))}
    </div>
  );
}
