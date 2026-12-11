import { useMutation, useQueryClient } from '@tanstack/react-query';
import { BookEventPayload, bookingsApi } from '../api/bookingsApi';

export function useBookEvent() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ eventId, ...payload }: { eventId: string } & BookEventPayload) =>
      bookingsApi.book(eventId, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['events'] });
      void queryClient.invalidateQueries({ queryKey: ['bookings'] });
      void queryClient.invalidateQueries({ queryKey: ['admin'] });
    },
  });
}
