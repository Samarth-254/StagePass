import { useState } from 'react';
import { ApiClientError } from '../api/httpClient';
import { AddSeatsModal } from '../components/admin/AddSeatsModal';
import { EventForm } from '../components/admin/EventForm';
import { EventTable } from '../components/admin/EventTable';
import { PageContainer } from '../components/layout/PageContainer';
import { Button } from '../components/ui/Button';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { EmptyState } from '../components/ui/EmptyState';
import { Pagination } from '../components/ui/Pagination';
import { Spinner } from '../components/ui/Spinner';
import { useToast } from '../components/ui/Toast';
import { useAdminEvents } from '../hooks/useAdminEvents';
import { useEvents } from '../hooks/useEvents';
import { CreateEventPayload, EventItem, UpdateEventPayload } from '../types/event';

export function AdminPage() {
  const [page, setPage] = useState(1);
  const { showToast } = useToast();
  const eventsQuery = useEvents(page, 12);
  const { createMutation, updateMutation, deleteMutation, addSeatsMutation } = useAdminEvents();

  const [isFormOpen, setIsFormOpen] = useState(false);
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
  const pagination = eventsQuery.data?.pagination;
  const totalSeatsOnPage = events.reduce((acc, ev) => acc + ev.totalSeats, 0);
  const totalAvailableOnPage = events.reduce((acc, ev) => acc + ev.seatsAvailable, 0);

  return (
    <PageContainer>
      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-rose-600">
            Organizer Console
          </p>
          <h1 className="mt-1 font-display text-3xl font-extrabold tracking-tight text-slate-900">
            Manage Events
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Create upcoming shows, update event details, expand seat capacity, or remove events.
          </p>
        </div>
        <Button onClick={handleOpenCreate}>+ New event</Button>
      </div>

      {!eventsQuery.isLoading && !eventsQuery.isError && events.length > 0 && (
        <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-2xl bg-white p-5 ring-1 ring-slate-200/90 shadow-xs">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Upcoming Events
            </p>
            <p className="mt-1 font-display text-2xl font-extrabold text-slate-900">
              {pagination?.total ?? events.length}
            </p>
          </div>
          <div className="rounded-2xl bg-white p-5 ring-1 ring-slate-200/90 shadow-xs">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Page Capacity
            </p>
            <p className="mt-1 font-display text-2xl font-extrabold text-slate-900">
              {totalSeatsOnPage.toLocaleString()}
            </p>
          </div>
          <div className="rounded-2xl bg-white p-5 ring-1 ring-slate-200/90 shadow-xs">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Seats Available
            </p>
            <p className="mt-1 font-display text-2xl font-extrabold text-emerald-600">
              {totalAvailableOnPage.toLocaleString()}
            </p>
          </div>
        </div>
      )}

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
            onEdit={handleOpenEdit}
            onAddSeats={setSeatsEvent}
            onDelete={setDeletingEvent}
          />
          {pagination && (
            <Pagination
              page={pagination.page}
              totalPages={pagination.totalPages}
              onPageChange={setPage}
            />
          )}
        </>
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
