import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ApiClientError } from '../api/httpClient';
import { BookModal } from '../components/events/BookModal';
import { EventFilters, EventFilterValues } from '../components/events/EventFilters';
import { EventGrid } from '../components/events/EventGrid';
import { PageContainer } from '../components/layout/PageContainer';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { Pagination } from '../components/ui/Pagination';
import { EventCardSkeleton } from '../components/ui/Skeleton';
import { useToast } from '../components/ui/Toast';
import { useBookEvent } from '../hooks/useBookEvent';
import { useDebounce } from '../hooks/useDebounce';
import { useEvents } from '../hooks/useEvents';
import { useEventSearch } from '../hooks/useEventSearch';
import { EventCategory, EventItem, EventSearchParams } from '../types/event';
import { toIsoWithOffset } from '../utils/format';

export function EventsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { showToast } = useToast();
  const bookMutation = useBookEvent();

  const [selectedEvent, setSelectedEvent] = useState<EventItem | null>(null);

  const filterValues: EventFilterValues = {
    name: searchParams.get('name') ?? '',
    venue: searchParams.get('venue') ?? '',
    category: searchParams.get('category') ?? '',
    dateFrom: searchParams.get('dateFrom') ?? '',
    dateTo: searchParams.get('dateTo') ?? '',
    minPrice: searchParams.get('minPrice') ?? '',
    maxPrice: searchParams.get('maxPrice') ?? '',
  };

  const page = Math.max(1, Number(searchParams.get('page') ?? '1') || 1);

  const debouncedName = useDebounce(filterValues.name, 400);
  const debouncedVenue = useDebounce(filterValues.venue, 400);

  const validationError = useMemo(() => {
    if (filterValues.minPrice !== '' && filterValues.maxPrice !== '') {
      if (Number(filterValues.minPrice) > Number(filterValues.maxPrice)) {
        return 'Minimum price cannot exceed maximum price.';
      }
    }
    if (filterValues.dateFrom && filterValues.dateTo) {
      if (new Date(filterValues.dateFrom).getTime() > new Date(filterValues.dateTo).getTime()) {
        return 'Start date must be before end date.';
      }
    }
    return null;
  }, [filterValues.minPrice, filterValues.maxPrice, filterValues.dateFrom, filterValues.dateTo]);

  const hasActiveFilters = Boolean(
    debouncedName.trim() ||
      debouncedVenue.trim() ||
      filterValues.category ||
      filterValues.dateFrom ||
      filterValues.dateTo ||
      filterValues.minPrice !== '' ||
      filterValues.maxPrice !== '',
  );

  const hasAnyInput = Boolean(
    filterValues.name ||
      filterValues.venue ||
      filterValues.category ||
      filterValues.dateFrom ||
      filterValues.dateTo ||
      filterValues.minPrice !== '' ||
      filterValues.maxPrice !== '',
  );

  const searchQueryParams: EventSearchParams = useMemo(
    () => ({
      name: debouncedName.trim() || undefined,
      venue: debouncedVenue.trim() || undefined,
      category: (filterValues.category || undefined) as EventCategory | undefined,
      dateFrom: filterValues.dateFrom ? toIsoWithOffset(filterValues.dateFrom) : undefined,
      dateTo: filterValues.dateTo ? toIsoWithOffset(filterValues.dateTo) : undefined,
      minPrice: filterValues.minPrice !== '' ? Number(filterValues.minPrice) : undefined,
      maxPrice: filterValues.maxPrice !== '' ? Number(filterValues.maxPrice) : undefined,
      page,
      limit: 12,
    }),
    [
      debouncedName,
      debouncedVenue,
      filterValues.category,
      filterValues.dateFrom,
      filterValues.dateTo,
      filterValues.minPrice,
      filterValues.maxPrice,
      page,
    ],
  );

  const listQuery = useEvents(page, 12, !hasActiveFilters && !validationError);
  const searchQuery = useEventSearch(searchQueryParams, hasActiveFilters && !validationError);
  const activeQuery = hasActiveFilters ? searchQuery : listQuery;

  const updateFilter = (field: keyof EventFilterValues, value: string) => {
    const next = new URLSearchParams(searchParams);
    if (value) {
      next.set(field, value);
    } else {
      next.delete(field);
    }
    next.set('page', '1');
    setSearchParams(next, { replace: true });
  };

  const clearFilters = () => {
    setSearchParams({}, { replace: true });
  };

  const handlePageChange = (nextPage: number) => {
    const next = new URLSearchParams(searchParams);
    next.set('page', String(nextPage));
    setSearchParams(next);
  };

  const handleConfirmBooking = async (tickets: number) => {
    if (!selectedEvent) return;
    try {
      await bookMutation.mutateAsync({ eventId: selectedEvent.id, tickets });
      showToast(`Booked ${tickets} ticket${tickets > 1 ? 's' : ''} for ${selectedEvent.name}!`, 'success');
      setSelectedEvent(null);
    } catch (err) {
      const message =
        err instanceof ApiClientError ? err.message : 'Booking failed. Please try again.';
      showToast(message, 'error');
      if (
        err instanceof ApiClientError &&
        (err.code === 'INSUFFICIENT_SEATS' || err.code === 'EVENT_ALREADY_STARTED')
      ) {
        void activeQuery.refetch();
      }
    }
  };

  const events = activeQuery.data?.data ?? [];
  const pagination = activeQuery.data?.pagination;

  return (
    <PageContainer>
      <section className="mb-8 rounded-2xl bg-gradient-to-br from-indigo-600 via-indigo-700 to-violet-700 px-6 py-8 text-white shadow-md sm:px-10">
        <p className="text-xs font-semibold uppercase tracking-widest text-indigo-200">
          Live Experiences
        </p>
        <h1 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">
          Discover upcoming events near you
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-indigo-100">
          Browse concerts, tech conferences, sports clashes, and theatre performances. Instant
          confirmation with real-time seat availability.
        </p>
      </section>

      <EventFilters
        values={filterValues}
        validationError={validationError}
        hasActiveFilters={hasAnyInput}
        onChange={updateFilter}
        onClear={clearFilters}
      />

      <div className="mt-8">
        {activeQuery.isLoading ? (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, idx) => (
              <EventCardSkeleton key={idx} />
            ))}
          </div>
        ) : activeQuery.isError ? (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 p-8 text-center">
            <p className="text-sm font-semibold text-rose-800">
              {activeQuery.error instanceof ApiClientError
                ? activeQuery.error.message
                : 'Failed to load events.'}
            </p>
            <Button variant="secondary" size="sm" className="mt-4" onClick={() => activeQuery.refetch()}>
              Retry
            </Button>
          </div>
        ) : events.length === 0 ? (
          <EmptyState
            title="No events match"
            description="Try adjusting your search keywords, category, price range, or dates."
            action={
              hasAnyInput ? (
                <Button variant="secondary" onClick={clearFilters}>
                  Clear filters
                </Button>
              ) : undefined
            }
          />
        ) : (
          <>
            <EventGrid events={events} onBook={setSelectedEvent} />
            {pagination && (
              <Pagination
                page={pagination.page}
                totalPages={pagination.totalPages}
                onPageChange={handlePageChange}
              />
            )}
          </>
        )}
      </div>

      <BookModal
        event={selectedEvent}
        isOpen={Boolean(selectedEvent)}
        isSubmitting={bookMutation.isPending}
        onClose={() => setSelectedEvent(null)}
        onConfirm={handleConfirmBooking}
      />
    </PageContainer>
  );
}
