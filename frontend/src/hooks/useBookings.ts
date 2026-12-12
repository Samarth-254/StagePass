import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { bookingsApi } from '../api/bookingsApi';
import { mergePages } from '../utils/infiniteCache';

export function useBookings(page: number, limit = 10) {
  return useQuery({
    queryKey: ['bookings', 'me', page, limit],
    queryFn: () => bookingsApi.getMyBookings(page, limit),
  });
}

export function useInfiniteBookings() {
  const query = useInfiniteQuery({
    queryKey: ['bookings', 'infinite'],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) => bookingsApi.getMyBookingsByCursor(pageParam, 20),
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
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
