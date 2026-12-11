import { useQuery } from '@tanstack/react-query';
import { eventsApi } from '../api/eventsApi';
import { EventSearchParams } from '../types/event';

export function useEventSearch(params: EventSearchParams, enabled = true) {
  return useQuery({
    queryKey: ['events', 'search', params],
    queryFn: () => eventsApi.search(params),
    enabled,
  });
}
