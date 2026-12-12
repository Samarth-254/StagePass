import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ApiClientError } from '../api/httpClient';
import { BookingCard } from '../components/bookings/BookingCard';
import { BookingDetailModal } from '../components/bookings/BookingDetailModal';
import { PageContainer } from '../components/layout/PageContainer';
import { Button } from '../components/ui/Button';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { EmptyState } from '../components/ui/EmptyState';
import { Spinner } from '../components/ui/Spinner';
import { useToast } from '../components/ui/Toast';
import { VirtualInfiniteList } from '../components/ui/VirtualInfiniteList';
import { useInfiniteBookings } from '../hooks/useBookings';
import { useCancelBooking } from '../hooks/useCancelBooking';
import { BookingItem } from '../types/booking';

type StatusFilter = 'all' | 'confirmed' | 'cancelled';

export function MyBookingsPage() {
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [detailBooking, setDetailBooking] = useState<BookingItem | null>(null);
  const [bookingToCancel, setBookingToCancel] = useState<BookingItem | null>(null);
  const { showToast } = useToast();

  const bookingsQuery = useInfiniteBookings();
  const cancelMutation = useCancelBooking();

  const handleConfirmCancel = async () => {
    if (!bookingToCancel) return;
    try {
      await cancelMutation.mutateAsync(bookingToCancel.id);
      showToast('Booking cancelled and seats returned.', 'success');
      setBookingToCancel(null);
    } catch (err) {
      const message =
        err instanceof ApiClientError ? err.message : 'Unable to cancel booking.';
      showToast(message, 'error');
      setBookingToCancel(null);
    }
  };

  const allBookings = bookingsQuery.items;

  const filteredBookings = useMemo(() => {
    if (statusFilter === 'all') return allBookings;
    return allBookings.filter((b) => b.status === statusFilter);
  }, [allBookings, statusFilter]);

  const confirmedCount = allBookings.filter((b) => b.status === 'confirmed').length;
  const cancelledCount = allBookings.filter((b) => b.status === 'cancelled').length;

  return (
    <PageContainer>
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-rose-600">Your Passes</p>
          <h1 className="mt-1 font-display text-3xl font-extrabold tracking-tight text-slate-900">
            My Bookings
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Click any pass to view full event details and booking receipt.
          </p>
        </div>

        {allBookings.length > 0 && (
          <div className="inline-flex rounded-xl bg-white p-1 ring-1 ring-slate-200 shadow-xs">
            {(
              [
                { key: 'all', label: `All (${allBookings.length})` },
                { key: 'confirmed', label: `Confirmed (${confirmedCount})` },
                { key: 'cancelled', label: `Cancelled (${cancelledCount})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setStatusFilter(tab.key)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  statusFilter === tab.key
                    ? 'bg-rose-600 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {bookingsQuery.isLoading ? (
        <div className="flex justify-center py-20">
          <Spinner size="lg" className="text-rose-600" />
        </div>
      ) : bookingsQuery.error && allBookings.length === 0 ? (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-8 text-center">
          <p className="text-sm font-semibold text-red-700">
            {bookingsQuery.error instanceof ApiClientError
              ? bookingsQuery.error.message
              : 'Failed to load bookings.'}
          </p>
          <Button
            variant="secondary"
            size="sm"
            className="mt-4"
            onClick={() => bookingsQuery.refetch()}
          >
            Retry
          </Button>
        </div>
      ) : allBookings.length === 0 ? (
        <EmptyState
          title="No bookings yet"
          description="You haven't booked any tickets yet. Explore upcoming events to reserve your seats."
          action={
            <Link
              to="/events"
              className="inline-flex items-center rounded-xl bg-rose-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-rose-500"
            >
              Browse events
            </Link>
          }
        />
      ) : filteredBookings.length === 0 ? (
        <EmptyState
          title={`No ${statusFilter} bookings`}
          description="Switch filter tabs to view your other bookings."
          action={
            <Button variant="secondary" onClick={() => setStatusFilter('all')}>
              Show all bookings
            </Button>
          }
        />
      ) : (
        <VirtualInfiniteList
          items={filteredBookings}
          total={statusFilter === 'all' ? bookingsQuery.total : filteredBookings.length}
          estimateRowHeight={210}
          columns={(width) => (width >= 768 ? 2 : 1)}
          hasNextPage={bookingsQuery.hasNextPage}
          isFetchingNextPage={bookingsQuery.isFetchingNextPage}
          fetchNextPage={bookingsQuery.fetchNextPage}
          error={bookingsQuery.error}
          onRetry={() => void bookingsQuery.fetchNextPage()}
          getItemKey={(bk) => bk.id}
          renderItem={(bk) => (
            <BookingCard
              booking={bk}
              onSelect={setDetailBooking}
              onCancel={setBookingToCancel}
            />
          )}
          skeletonRow={(cols) => (
            <div className={`grid gap-6 ${cols === 1 ? 'grid-cols-1' : 'grid-cols-2'}`}>
              {Array.from({ length: cols }).map((_, idx) => (
                <div
                  key={idx}
                  className="h-44 animate-pulse rounded-2xl border border-slate-200 bg-slate-100"
                />
              ))}
            </div>
          )}
          emptyState={
            <EmptyState
              title="No bookings found"
              description="You have no matching bookings."
            />
          }
          ariaLabel="My bookings"
          itemLabel="bookings"
        />
      )}

      <BookingDetailModal
        booking={detailBooking}
        isOpen={Boolean(detailBooking)}
        onClose={() => setDetailBooking(null)}
        onCancel={setBookingToCancel}
      />

      <ConfirmDialog
        isOpen={Boolean(bookingToCancel)}
        onClose={() => setBookingToCancel(null)}
        onConfirm={handleConfirmCancel}
        isLoading={cancelMutation.isPending}
        title="Cancel booking?"
        description={
          bookingToCancel
            ? `Cancel ${bookingToCancel.tickets} ticket(s) for ${
                bookingToCancel.event?.name ?? 'this event'
              }? Your seats will be released immediately.`
            : ''
        }
        confirmLabel="Yes, cancel booking"
        cancelLabel="Keep booking"
      />
    </PageContainer>
  );
}
