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
        <p className="text-xs font-semibold uppercase tracking-widest text-fuchsia-400">
          Your Wallet
        </p>
        <h1 className="mt-1 font-display text-3xl font-extrabold tracking-tight text-white">
          My Tickets
        </h1>
        <p className="mt-1.5 text-sm text-zinc-400">
          Manage your upcoming passes. Confirmed tickets can be cancelled anytime before the show
          starts.
        </p>
      </div>

      {bookingsQuery.isLoading ? (
        <div className="flex justify-center py-20">
          <Spinner size="lg" className="text-fuchsia-400" />
        </div>
      ) : bookingsQuery.isError ? (
        <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-8 text-center">
          <p className="text-sm font-semibold text-rose-200">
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
          title="No tickets yet"
          description="You haven't booked any events yet. Explore upcoming shows and lock in your seats."
          action={
            <Link
              to="/events"
              className="inline-flex items-center rounded-xl bg-gradient-to-r from-violet-600 via-fuchsia-600 to-rose-500 px-5 py-2.5 text-sm font-semibold text-white shadow-lg hover:brightness-110"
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
