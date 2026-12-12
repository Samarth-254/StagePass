import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { eventsApi } from '../api/eventsApi';
import { EventSearchParams } from '../types/event';
import { mergePages } from '../utils/infiniteCache';

export function useEvents(page: number, limit = 12, enabled = true) {
  return useQuery({
    queryKey: ['events', 'list', page, limit],
    queryFn: () => eventsApi.list(page, limit),
    enabled,
  });
}

export function useInfiniteEvents(
  filters: Omit<EventSearchParams, 'page' | 'limit' | 'cursor'>,
  hasActiveFilters: boolean,
  enabled = true,
) {
  const query = useInfiniteQuery({
    queryKey: ['events', 'infinite', hasActiveFilters ? filters : 'all'],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) =>
      hasActiveFilters
        ? eventsApi.search({ ...filters, cursor: pageParam, limit: 20 })
        : eventsApi.listByCursor(pageParam, 20),
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    enabled,
  });

  const pages = query.data?.pages ?? [];
  const items = mergePages(pages);
  const total = pages[0]?.pagination.total ?? 0;

  return {
    items,
    total,
    isLoading: query.isLoading,
    isFetchingNextPage: query.isFetchingNextPage,
    hasNextPage: Boolean(query.hasNextPage),
    fetchNextPage: query.fetchNextPage,
    error: query.error,
    refetch: query.refetch,
  };
}
