import { InfiniteData, useMutation, useQueryClient } from '@tanstack/react-query';
import { bookingsApi } from '../api/bookingsApi';
import { PaginatedResponse } from '../types/api';
import { BookingItem } from '../types/booking';
import { EventItem } from '../types/event';
import { patchBookingCancelled, patchEventSeats } from '../utils/infiniteCache';

export function useCancelBooking() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (bookingId: string) => bookingsApi.cancel(bookingId),
    onSuccess: (res, bookingId) => {
      queryClient.setQueriesData<InfiniteData<PaginatedResponse<BookingItem>>>(
        { queryKey: ['bookings', 'infinite'] },
        (old) =>
          patchBookingCancelled(
            old,
            bookingId,
            res.booking.cancelledAt ?? new Date().toISOString(),
          ),
      );
      if (res.booking.eventId && res.booking.tickets > 0) {
        queryClient.setQueriesData<InfiniteData<PaginatedResponse<EventItem>>>(
          { queryKey: ['events', 'infinite'] },
          (old) => patchEventSeats(old, res.booking.eventId, res.booking.tickets),
        );
      }
      void queryClient.invalidateQueries({
        queryKey: ['bookings'],
        refetchType: 'none',
      });
      void queryClient.invalidateQueries({
        queryKey: ['events'],
        refetchType: 'none',
      });
    },
  });
}
