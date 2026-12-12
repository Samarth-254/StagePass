import { InfiniteData, useMutation, useQueryClient } from '@tanstack/react-query';
import { BookEventPayload, bookingsApi } from '../api/bookingsApi';
import { PaginatedResponse } from '../types/api';
import { EventItem } from '../types/event';
import { patchEventSeats } from '../utils/infiniteCache';

export function useBookEvent() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ eventId, ...payload }: { eventId: string } & BookEventPayload) =>
      bookingsApi.book(eventId, payload),
    onSuccess: (_data, variables) => {
      queryClient.setQueriesData<InfiniteData<PaginatedResponse<EventItem>>>(
        { queryKey: ['events', 'infinite'] },
        (old) => patchEventSeats(old, variables.eventId, -variables.tickets),
      );
      void queryClient.invalidateQueries({
        queryKey: ['events'],
        refetchType: 'none',
      });
      void queryClient.invalidateQueries({ queryKey: ['bookings'] });
      void queryClient.invalidateQueries({ queryKey: ['admin'] });
    },
  });
}
