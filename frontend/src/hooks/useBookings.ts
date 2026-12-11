import { useQuery } from '@tanstack/react-query';
import { bookingsApi } from '../api/bookingsApi';

export function useBookings(page: number, limit = 10) {
  return useQuery({
    queryKey: ['bookings', 'me', page, limit],
    queryFn: () => bookingsApi.getMyBookings(page, limit),
  });
}
