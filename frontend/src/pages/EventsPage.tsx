import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { ApiClientError } from '../api/httpClient';
import { BookingSuccessModal } from '../components/events/BookingSuccessModal';
import { AttendeeDetails, BookModal } from '../components/events/BookModal';
import { EventArtwork } from '../components/events/EventArtwork';
import { EventCard } from '../components/events/EventCard';
import { EventDetailModal } from '../components/events/EventDetailModal';
import { EventFilters, EventFilterValues } from '../components/events/EventFilters';
import { PageContainer } from '../components/layout/PageContainer';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { ConfettiPopper } from '../components/ui/ConfettiPopper';
import { EmptyState } from '../components/ui/EmptyState';
import { EventCardSkeleton } from '../components/ui/Skeleton';
import { useToast } from '../components/ui/Toast';
import { VirtualInfiniteList } from '../components/ui/VirtualInfiniteList';
import { useAuth } from '../context/AuthContext';
import { useBookEvent } from '../hooks/useBookEvent';
import { useDebounce } from '../hooks/useDebounce';
import { useEvents, useInfiniteEvents } from '../hooks/useEvents';
import { BookingItem } from '../types/booking';
import { EventCategory, EventItem, EventSearchParams } from '../types/event';
import { CATEGORY_LABELS } from '../utils/constants';
import { getEventStatus } from '../utils/eventStatus';
import { formatLocalDateTime, formatPrice, toIsoWithOffset } from '../utils/format';

export function EventsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const { user, updateUser } = useAuth();
  const bookMutation = useBookEvent();

  const [selectedEvent, setSelectedEvent] = useState<EventItem | null>(null);
  const [bookingConflictError, setBookingConflictError] = useState<{
    code: string;
    message: string;
  } | null>(null);
  const idempotencyKeyRef = useRef<string | undefined>(undefined);
  const [detailEvent, setDetailEvent] = useState<EventItem | null>(null);
  const [confirmedBooking, setConfirmedBooking] = useState<{
    booking: BookingItem;
    attendee: AttendeeDetails;
  } | null>(null);
  const [showPoppers, setShowPoppers] = useState(false);

  const filterValues: EventFilterValues = {
    name: searchParams.get('name') ?? '',
    venue: searchParams.get('venue') ?? '',
    category: searchParams.get('category') ?? '',
    dateFrom: searchParams.get('dateFrom') ?? '',
    dateTo: searchParams.get('dateTo') ?? '',
    minPrice: searchParams.get('minPrice') ?? '',
    maxPrice: searchParams.get('maxPrice') ?? '',
  };

  const debouncedName = useDebounce(filterValues.name, 400);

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
      filterValues.venue.trim() ||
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

  const searchQueryParams: Omit<EventSearchParams, 'page' | 'limit' | 'cursor'> = useMemo(
    () => ({
      name: debouncedName.trim() || undefined,
      venue: filterValues.venue.trim() || undefined,
      category: (filterValues.category || undefined) as EventCategory | undefined,
      dateFrom: filterValues.dateFrom ? toIsoWithOffset(filterValues.dateFrom) : undefined,
      dateTo: filterValues.dateTo ? toIsoWithOffset(filterValues.dateTo) : undefined,
      minPrice: filterValues.minPrice !== '' ? Number(filterValues.minPrice) : undefined,
      maxPrice: filterValues.maxPrice !== '' ? Number(filterValues.maxPrice) : undefined,
    }),
    [
      debouncedName,
      filterValues.venue,
      filterValues.category,
      filterValues.dateFrom,
      filterValues.dateTo,
      filterValues.minPrice,
      filterValues.maxPrice,
    ],
  );

  const allCitiesQuery = useEvents(1, 100, true);
  const infiniteQuery = useInfiniteEvents(searchQueryParams, hasActiveFilters, !validationError);

  const filterKey = JSON.stringify(searchQueryParams);
  const prevFilterKeyRef = useRef(filterKey);
  useEffect(() => {
    if (prevFilterKeyRef.current !== filterKey) {
      prevFilterKeyRef.current = filterKey;
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, [filterKey]);

  // Best-effort scroll restoration via sessionStorage
  useEffect(() => {
    const storageKey = `events-scroll:${location.search}`;
    const saved = sessionStorage.getItem(storageKey);
    if (saved) {
      const y = Number(saved);
      if (Number.isFinite(y) && y > 0) {
        window.requestAnimationFrame(() => window.scrollTo(0, y));
      }
    }
    const onScroll = () => {
      sessionStorage.setItem(storageKey, String(window.scrollY));
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [location.search]);

  const availableCities = useMemo(() => {
    const citySet = new Set<string>();
    const sourceEvents = allCitiesQuery.data?.data ?? infiniteQuery.items;
    for (const ev of sourceEvents) {
      const parts = ev.venue.split(',');
      const city = parts[parts.length - 1]?.trim();
      if (city) {
        citySet.add(city);
      }
    }
    if (filterValues.venue) {
      citySet.add(filterValues.venue);
    }
    return Array.from(citySet).sort((a, b) => a.localeCompare(b));
  }, [allCitiesQuery.data, infiniteQuery.items, filterValues.venue]);

  const updateFilter = (field: keyof EventFilterValues, value: string) => {
    const next = new URLSearchParams(searchParams);
    next.delete('page');
    if (value) {
      next.set(field, value);
    } else {
      next.delete(field);
    }
    setSearchParams(next, { replace: true });
  };

  const clearFilters = () => {
    setSearchParams({}, { replace: true });
  };

  const handleConfirmBooking = async (tickets: number, attendee: AttendeeDetails) => {
    if (!selectedEvent) return;
    try {
      const res = await bookMutation.mutateAsync({
        eventId: selectedEvent.id,
        tickets,
        attendeeName: attendee.name,
        attendeeEmail: attendee.email,
        attendeePhone: attendee.phone,
        verificationToken: attendee.verificationToken,
        idempotencyKey: idempotencyKeyRef.current,
      });
      setSelectedEvent(null);
      setConfirmedBooking({ booking: res.booking, attendee });
      if (attendee.phone && user && user.phone !== attendee.phone) {
        updateUser({ ...user, phone: attendee.phone });
      }
      setShowPoppers(true);
      window.setTimeout(() => setShowPoppers(false), 5000);
    } catch (err) {
      const message =
        err instanceof ApiClientError ? err.message : 'Booking failed. Please try again.';
      showToast(message, 'error');
      if (
        err instanceof ApiClientError &&
        (err.code === 'INSUFFICIENT_SEATS' ||
          err.code === 'EVENT_ALREADY_STARTED' ||
          err.code === 'EVENT_NOT_FOUND')
      ) {
        setBookingConflictError({ code: err.code, message });
        void infiniteQuery.refetch();
      }
    }
  };

  const events = infiniteQuery.items;
  const totalEvents = infiniteQuery.total;
  const showBentoShowcase = !hasActiveFilters && events.length >= 3;
  const leadEvent = showBentoShowcase ? events[0] : null;
  const sideEvents = showBentoShowcase ? events.slice(1, 3) : [];
  const gridEvents = showBentoShowcase ? events.slice(3) : events;

  return (
    <div>
      <EventFilters
        values={filterValues}
        cities={availableCities}
        validationError={validationError}
        hasActiveFilters={hasAnyInput}
        onChange={updateFilter}
        onClear={clearFilters}
      />

      <PageContainer>
        {infiniteQuery.isLoading ? (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, idx) => (
              <EventCardSkeleton key={idx} />
            ))}
          </div>
        ) : infiniteQuery.error && events.length === 0 ? (
          <div className="rounded-2xl border border-red-200 bg-red-50 p-8 text-center">
            <p className="text-sm font-semibold text-red-700">
              {infiniteQuery.error instanceof ApiClientError
                ? infiniteQuery.error.message
                : 'Failed to load events.'}
            </p>
            <Button
              variant="secondary"
              size="sm"
              className="mt-4"
              onClick={() => infiniteQuery.refetch()}
            >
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
          <div className="space-y-10">
            {showBentoShowcase && leadEvent && (
              <section aria-label="Recommended events">
                <div className="mb-4 flex items-center justify-between">
                  <h1 className="font-display text-xl font-extrabold tracking-tight text-slate-900 sm:text-2xl">
                    Recommended For You
                  </h1>
                  <span className="text-xs font-semibold uppercase tracking-wider text-rose-600">
                    Handpicked
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
                  <article
                    onClick={() => setDetailEvent(leadEvent)}
                    className="group relative flex cursor-pointer flex-col justify-between overflow-hidden rounded-2xl bg-white ring-1 ring-slate-200/90 shadow-sm transition-shadow hover:shadow-lg lg:col-span-7"
                  >
                    {getEventStatus(leadEvent) === 'SOLD_OUT' && (
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center bg-slate-900/40 backdrop-blur-[1px]"
                      >
                        <span className="-rotate-6 rounded-xl border-2 border-white/90 bg-red-600/95 px-6 py-2.5 font-display text-lg font-extrabold uppercase tracking-[0.2em] text-white shadow-2xl">
                          Sold Out
                        </span>
                      </div>
                    )}
                    <div className="relative h-64 w-full sm:h-72">
                      <EventArtwork
                        category={leadEvent.category}
                        imageUrl={leadEvent.imageUrl}
                        alt={leadEvent.name}
                        className="h-full w-full"
                      />
                      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/95 via-slate-950/60 to-transparent p-6 text-white">
                        <Badge variant="rose">{CATEGORY_LABELS[leadEvent.category]}</Badge>
                        <h2 className="mt-2 font-display text-2xl font-extrabold tracking-tight sm:text-3xl">
                          {leadEvent.name}
                        </h2>
                        <p className="mt-1 text-sm text-slate-200">
                          {leadEvent.venue} &middot; {formatLocalDateTime(leadEvent.dateTime)}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between bg-white px-6 py-4">
                      <div>
                        <p className="text-xs font-medium text-slate-500">
                          {leadEvent.seatsAvailable} seats available
                        </p>
                        <p className="font-display text-xl font-extrabold text-slate-900">
                          {formatPrice(leadEvent.ticketPrice)}
                        </p>
                      </div>
                      <Button
                        disabled={
                          getEventStatus(leadEvent) === 'SOLD_OUT' ||
                          getEventStatus(leadEvent) === 'STARTED'
                        }
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedEvent(leadEvent);
                        }}
                      >
                        {getEventStatus(leadEvent) === 'SOLD_OUT' ? 'Sold out' : 'Book Now'}
                      </Button>
                    </div>
                  </article>

                  <div className="flex flex-col gap-5 lg:col-span-5">
                    {sideEvents.map((ev) => {
                      const status = getEventStatus(ev);
                      const disabled = status === 'SOLD_OUT' || status === 'STARTED';
                      return (
                        <article
                          key={ev.id}
                          onClick={() => setDetailEvent(ev)}
                          className={`group relative flex flex-1 cursor-pointer overflow-hidden rounded-2xl bg-white ring-1 ring-slate-200/90 shadow-xs transition-shadow hover:shadow-md ${
                            status === 'SOLD_OUT' ? 'grayscale-[40%]' : ''
                          }`}
                        >
                          {status === 'SOLD_OUT' && (
                            <div
                              aria-hidden="true"
                              className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-slate-900/35 backdrop-blur-[1px]"
                            >
                              <span className="-rotate-6 rounded-xl border-2 border-white/90 bg-red-600/95 px-4 py-1.5 font-display text-sm font-extrabold uppercase tracking-[0.2em] text-white shadow-xl">
                                Sold Out
                              </span>
                            </div>
                          )}
                          <div className="relative w-32 shrink-0 sm:w-36">
                            <EventArtwork
                              category={ev.category}
                              imageUrl={ev.imageUrl}
                              alt={ev.name}
                              className="h-full w-full"
                            />
                          </div>
                          <div className="flex flex-1 flex-col justify-between p-4">
                            <div>
                              <div className="flex items-center justify-between gap-2">
                                <Badge variant="slate">{CATEGORY_LABELS[ev.category]}</Badge>
                                {status === 'LOW' && (
                                  <span className="text-[11px] font-bold text-amber-700">
                                    Only {ev.seatsAvailable} left
                                  </span>
                                )}
                                {status === 'SOLD_OUT' && (
                                  <span className="text-[11px] font-bold text-red-600">
                                    Sold out
                                  </span>
                                )}
                              </div>
                              <h3 className="mt-2 font-display text-base font-bold text-slate-900 group-hover:text-rose-600">
                                {ev.name}
                              </h3>
                              <p className="mt-0.5 truncate text-xs text-slate-500">{ev.venue}</p>
                              <p className="mt-1 text-xs font-medium text-slate-600">
                                {formatLocalDateTime(ev.dateTime)}
                              </p>
                            </div>
                            <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5">
                              <span className="font-display text-base font-extrabold text-slate-900">
                                {formatPrice(ev.ticketPrice)}
                              </span>
                              <Button
                                size="sm"
                                disabled={disabled}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setSelectedEvent(ev);
                                }}
                              >
                                {status === 'SOLD_OUT' ? 'Sold out' : 'Book'}
                              </Button>
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </div>
              </section>
            )}

            {gridEvents.length > 0 && (
              <section aria-label="Upcoming events">
                <div className="mb-4 flex items-center justify-between">
                  <h2 className="font-display text-xl font-extrabold tracking-tight text-slate-900">
                    {hasActiveFilters ? 'Search Results' : 'All Upcoming Events'}
                  </h2>
                </div>
                <VirtualInfiniteList
                  items={gridEvents}
                  total={showBentoShowcase ? Math.max(0, totalEvents - 3) : totalEvents}
                  estimateRowHeight={420}
                  hasNextPage={infiniteQuery.hasNextPage}
                  isFetchingNextPage={infiniteQuery.isFetchingNextPage}
                  fetchNextPage={infiniteQuery.fetchNextPage}
                  error={infiniteQuery.error}
                  onRetry={() => void infiniteQuery.fetchNextPage()}
                  getItemKey={(ev) => ev.id}
                  renderItem={(ev) => (
                    <EventCard
                      event={ev}
                      onSelect={setDetailEvent}
                      onBook={setSelectedEvent}
                    />
                  )}
                  skeletonRow={(cols) => (
                    <div
                      className={`grid gap-6 ${
                        cols === 1 ? 'grid-cols-1' : cols === 2 ? 'grid-cols-2' : 'grid-cols-3'
                      }`}
                    >
                      {Array.from({ length: cols }).map((_, idx) => (
                        <EventCardSkeleton key={idx} />
                      ))}
                    </div>
                  )}
                  emptyState={
                    <EmptyState
                      title="No events match"
                      description="Try adjusting your search keywords, category, price range, or dates."
                    />
                  }
                  ariaLabel="Upcoming events"
                  itemLabel="events"
                />
              </section>
            )}
          </div>
        )}
      </PageContainer>

      <EventDetailModal
        event={detailEvent}
        isOpen={Boolean(detailEvent)}
        onClose={() => setDetailEvent(null)}
        onBook={setSelectedEvent}
      />

      <BookModal
        event={selectedEvent}
        isOpen={Boolean(selectedEvent)}
        isSubmitting={bookMutation.isPending}
        bookingError={bookingConflictError}
        onAvailabilityChange={() => void infiniteQuery.refetch()}
        onClose={() => {
          setSelectedEvent(null);
          setBookingConflictError(null);
        }}
        onConfirm={handleConfirmBooking}
        onIdempotencyKeyChange={(key) => {
          idempotencyKeyRef.current = key;
        }}
      />

      <BookingSuccessModal
        booking={confirmedBooking?.booking ?? null}
        attendee={confirmedBooking?.attendee ?? null}
        isOpen={Boolean(confirmedBooking)}
        onClose={() => {
          setConfirmedBooking(null);
          setShowPoppers(false);
        }}
        onViewBookings={() => {
          setConfirmedBooking(null);
          setShowPoppers(false);
          navigate('/bookings');
        }}
      />

      <ConfettiPopper active={showPoppers} />
    </div>
  );
}
