import { useQuery } from '@tanstack/react-query';
import { eventsApi } from '../api/eventsApi';

export function useEvents(page: number, limit = 12, enabled = true) {
  return useQuery({
    queryKey: ['events', 'list', page, limit],
    queryFn: () => eventsApi.list(page, limit),
    enabled,
  });
}
