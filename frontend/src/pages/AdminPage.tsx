import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ApiClientError } from '../api/httpClient';
import { AddSeatsModal } from '../components/admin/AddSeatsModal';
import { AdminAnalyticsSection } from '../components/admin/AdminAnalyticsSection';
import { AdminBookingsSection } from '../components/admin/AdminBookingsSection';
import { CheckInModal } from '../components/admin/CheckInModal';
import { EventForm } from '../components/admin/EventForm';
import { EventTable } from '../components/admin/EventTable';
import { ImportEventsModal } from '../components/admin/ImportEventsModal';
import { PageContainer } from '../components/layout/PageContainer';
import { Button } from '../components/ui/Button';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { EmptyState } from '../components/ui/EmptyState';
import { Pagination } from '../components/ui/Pagination';
import { Spinner } from '../components/ui/Spinner';
import { useToast } from '../components/ui/Toast';
import {
  useAdminAnalytics,
  useAdminBookings,
  useCheckInBooking,
  useExportBookingsCsv,
} from '../hooks/useAdminDashboard';
import { useAdminEvents } from '../hooks/useAdminEvents';
import { useImportConfirm, useImportPreview } from '../hooks/useEventImport';
import { useEvents } from '../hooks/useEvents';
import { BookingStatus } from '../types/booking';
import { CreateEventPayload, EventItem, UpdateEventPayload } from '../types/event';

type AdminTab = 'analytics' | 'events' | 'bookings';

const SECTION_META: Record<AdminTab, { title: string; subtitle: string }> = {
  analytics: {
    title: 'Analytics & Overview',
    subtitle: 'Track ticket revenue, 7-day sales trends, occupancy, and top-performing events.',
  },
  events: {
    title: 'Manage Events',
    subtitle: 'Create upcoming shows, update event details, expand capacity, or delete events.',
  },
  bookings: {
    title: 'Bookings & Attendees',
    subtitle: 'Inspect every booking with attendee contact details, pass IDs, and status.',
  },
};

export function AdminPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const rawTab = searchParams.get('tab');
  const activeTab: AdminTab =
    rawTab === 'events' || rawTab === 'bookings' ? rawTab : 'analytics';

  const [eventsPage, setEventsPage] = useState(1);
  const [bookingsPage, setBookingsPage] = useState(1);
  const [bookingEventId, setBookingEventId] = useState('');
  const [bookingStatus, setBookingStatus] = useState<'' | BookingStatus>('');

  const { showToast } = useToast();
  const eventsQuery = useEvents(eventsPage, 12);
  const allEventsForDropdown = useEvents(1, 100);
  const analyticsQuery = useAdminAnalytics();
  const bookingsQuery = useAdminBookings({
    eventId: bookingEventId || undefined,
    status: bookingStatus || undefined,
    page: bookingsPage,
    limit: 20,
  });

  const { createMutation, updateMutation, deleteMutation, addSeatsMutation } = useAdminEvents();
  const checkInMutation = useCheckInBooking();
  const exportCsvMutation = useExportBookingsCsv();
  const importPreviewMutation = useImportPreview();
  const importConfirmMutation = useImportConfirm();

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [isCheckInOpen, setIsCheckInOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<EventItem | null>(null);
  const [seatsEvent, setSeatsEvent] = useState<EventItem | null>(null);
  const [deletingEvent, setDeletingEvent] = useState<EventItem | null>(null);

  const handleOpenCreate = () => {
    setEditingEvent(null);
    setIsFormOpen(true);
  };

  const handleOpenEdit = (event: EventItem) => {
    setEditingEvent(event);
    setIsFormOpen(true);
  };

  const handleViewEventAttendees = (eventId: string) => {
    setBookingEventId(eventId);
    setBookingsPage(1);
    setSearchParams({ tab: 'bookings' });
  };

  const handleCreate = async (payload: CreateEventPayload) => {
    await createMutation.mutateAsync(payload);
    showToast('Event created successfully.', 'success');
    setIsFormOpen(false);
  };

  const handleUpdate = async (id: string, payload: UpdateEventPayload) => {
    await updateMutation.mutateAsync({ id, payload });
    showToast('Event updated successfully.', 'success');
    setIsFormOpen(false);
    setEditingEvent(null);
  };

  const handleAddSeats = async (eventId: string, seats: number) => {
    await addSeatsMutation.mutateAsync({ id: eventId, seats });
    showToast(`Added ${seats} seats.`, 'success');
    setSeatsEvent(null);
  };

  const handleConfirmDelete = async () => {
    if (!deletingEvent) return;
    try {
      await deleteMutation.mutateAsync(deletingEvent.id);
      showToast('Event deleted and confirmed bookings cancelled.', 'success');
      setDeletingEvent(null);
    } catch (err) {
      const message =
        err instanceof ApiClientError ? err.message : 'Unable to delete event.';
      showToast(message, 'error');
      setDeletingEvent(null);
    }
  };

  const events = eventsQuery.data?.data ?? [];
  const eventsPagination = eventsQuery.data?.pagination;
  const meta = SECTION_META[activeTab];

  return (
    <PageContainer>
      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-rose-600">
            Organizer Console
          </p>
          <h1 className="mt-1 font-display text-3xl font-extrabold tracking-tight text-slate-900">
            {meta.title}
          </h1>
          <p className="mt-1 text-sm text-slate-500">{meta.subtitle}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Button variant="secondary" onClick={() => setIsImportOpen(true)}>
            Import from document
          </Button>
          <Button onClick={handleOpenCreate}>+ New event</Button>
        </div>
      </div>

      {activeTab === 'analytics' && (
        <>
          {analyticsQuery.isLoading ? (
            <div className="flex justify-center py-20">
              <Spinner size="lg" className="text-rose-600" />
            </div>
          ) : analyticsQuery.isError ? (
            <div className="rounded-2xl border border-red-200 bg-red-50 p-8 text-center">
              <p className="text-sm font-semibold text-red-700">Failed to load analytics.</p>
              <Button
                variant="secondary"
                size="sm"
                className="mt-4"
                onClick={() => analyticsQuery.refetch()}
              >
                Retry
              </Button>
            </div>
          ) : analyticsQuery.data ? (
            <AdminAnalyticsSection
              analytics={analyticsQuery.data.analytics}
              onSelectEventAttendees={handleViewEventAttendees}
            />
          ) : null}
        </>
      )}

      {activeTab === 'events' && (
        <>
          {eventsQuery.isLoading ? (
            <div className="flex justify-center py-20">
              <Spinner size="lg" className="text-rose-600" />
            </div>
          ) : eventsQuery.isError ? (
            <div className="rounded-2xl border border-red-200 bg-red-50 p-8 text-center">
              <p className="text-sm font-semibold text-red-700">
                {eventsQuery.error instanceof ApiClientError
                  ? eventsQuery.error.message
                  : 'Failed to load events.'}
              </p>
              <Button
                variant="secondary"
                size="sm"
                className="mt-4"
                onClick={() => eventsQuery.refetch()}
              >
                Retry
              </Button>
            </div>
          ) : events.length === 0 ? (
            <EmptyState
              title="No upcoming events"
              description="Create your first event to start accepting bookings."
              action={<Button onClick={handleOpenCreate}>+ New event</Button>}
            />
          ) : (
            <>
              <EventTable
                events={events}
                onViewAttendees={(ev) => handleViewEventAttendees(ev.id)}
                onEdit={handleOpenEdit}
                onAddSeats={setSeatsEvent}
                onDelete={setDeletingEvent}
              />
              {eventsPagination && (
                <Pagination
                  page={eventsPagination.page ?? 1}
                  totalPages={eventsPagination.totalPages ?? 1}
                  onPageChange={setEventsPage}
                />
              )}
            </>
          )}
        </>
      )}

      {activeTab === 'bookings' && (
        <AdminBookingsSection
          bookings={bookingsQuery.data?.data ?? []}
          events={allEventsForDropdown.data?.data ?? events}
          isLoading={bookingsQuery.isLoading}
          selectedEventId={bookingEventId}
          selectedStatus={bookingStatus}
          page={bookingsQuery.data?.pagination.page ?? 1}
          totalPages={bookingsQuery.data?.pagination.totalPages ?? 1}
          onEventFilterChange={(id) => {
            setBookingEventId(id);
            setBookingsPage(1);
          }}
          onStatusFilterChange={(st) => {
            setBookingStatus(st);
            setBookingsPage(1);
          }}
          onPageChange={setBookingsPage}
          onOpenCheckIn={() => setIsCheckInOpen(true)}
          onExportCsv={async () => {
            try {
              const blob = await exportCsvMutation.mutateAsync({
                eventId: bookingEventId || undefined,
                status: bookingStatus || undefined,
              });
              const url = URL.createObjectURL(blob);
              const link = document.createElement('a');
              link.href = url;
              link.download = 'stagepass-bookings.csv';
              document.body.appendChild(link);
              link.click();
              document.body.removeChild(link);
              URL.revokeObjectURL(url);
              showToast('Bookings CSV exported.', 'success');
            } catch {
              showToast('Failed to export bookings CSV.', 'error');
            }
          }}
          isExporting={exportCsvMutation.isPending}
        />
      )}

      <EventForm
        isOpen={isFormOpen}
        editingEvent={editingEvent}
        isSubmitting={createMutation.isPending || updateMutation.isPending}
        onClose={() => {
          setIsFormOpen(false);
          setEditingEvent(null);
        }}
        onCreate={handleCreate}
        onUpdate={handleUpdate}
      />

      <AddSeatsModal
        event={seatsEvent}
        isOpen={Boolean(seatsEvent)}
        isSubmitting={addSeatsMutation.isPending}
        onClose={() => setSeatsEvent(null)}
        onSubmit={handleAddSeats}
      />

      <ImportEventsModal
        isOpen={isImportOpen}
        onClose={() => setIsImportOpen(false)}
        onPreview={(file) => importPreviewMutation.mutateAsync(file)}
        onConfirm={(payload) => importConfirmMutation.mutateAsync(payload)}
        isPreviewing={importPreviewMutation.isPending}
        isConfirming={importConfirmMutation.isPending}
      />

      <CheckInModal
        isOpen={isCheckInOpen}
        onClose={() => setIsCheckInOpen(false)}
        onCheckIn={(code) => checkInMutation.mutateAsync(code)}
        isCheckingIn={checkInMutation.isPending}
      />

      <ConfirmDialog
        isOpen={Boolean(deletingEvent)}
        onClose={() => setDeletingEvent(null)}
        onConfirm={handleConfirmDelete}
        isLoading={deleteMutation.isPending}
        title="Delete event?"
        description={
          deletingEvent
            ? `Deleting "${deletingEvent.name}" will immediately cancel all confirmed bookings for this event. This action cannot be undone.`
            : ''
        }
        confirmLabel="Delete event"
        cancelLabel="Cancel"
      />
    </PageContainer>
  );
}
