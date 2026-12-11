import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ApiClientError } from '../api/httpClient';
import { BookingList } from '../components/bookings/BookingList';
import { PageContainer } from '../components/layout/PageContainer';
import { Button } from '../components/ui/Button';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { EmptyState } from '../components/ui/EmptyState';
import { Pagination } from '../components/ui/Pagination';
import { Spinner } from '../components/ui/Spinner';
import { useToast } from '../components/ui/Toast';
import { useBookings } from '../hooks/useBookings';
import { useCancelBooking } from '../hooks/useCancelBooking';
import { BookingItem } from '../types/booking';

export function MyBookingsPage() {
  const [page, setPage] = useState(1);
  const [bookingToCancel, setBookingToCancel] = useState<BookingItem | null>(null);
  const { showToast } = useToast();

  const bookingsQuery = useBookings(page, 10);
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

  const bookings = bookingsQuery.data?.data ?? [];
  const pagination = bookingsQuery.data?.pagination;

  return (
    <PageContainer>
      <div className="mb-8">
        <p className="text-xs font-bold uppercase tracking-widest text-rose-600">Your Passes</p>
        <h1 className="mt-1 font-display text-3xl font-extrabold tracking-tight text-slate-900">
          My Bookings
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          View your confirmed and cancelled tickets. Upcoming bookings can be cancelled before the
          event starts.
        </p>
      </div>

      {bookingsQuery.isLoading ? (
        <div className="flex justify-center py-20">
          <Spinner size="lg" className="text-rose-600" />
        </div>
      ) : bookingsQuery.isError ? (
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
      ) : bookings.length === 0 ? (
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
      ) : (
        <>
          <BookingList bookings={bookings} onCancel={setBookingToCancel} />
          {pagination && (
            <Pagination
              page={pagination.page}
              totalPages={pagination.totalPages}
              onPageChange={setPage}
            />
          )}
        </>
      )}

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
