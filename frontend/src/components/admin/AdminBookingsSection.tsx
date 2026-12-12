import { useMemo, useState } from 'react';
import { AdminBookingItem } from '../../types/admin';
import { BookingStatus } from '../../types/booking';
import { EventItem } from '../../types/event';
import { formatLocalDateTime, formatPrice } from '../../utils/format';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { EmptyState } from '../ui/EmptyState';
import { Modal } from '../ui/Modal';
import { Pagination } from '../ui/Pagination';
import { Select } from '../ui/Select';
import { Spinner } from '../ui/Spinner';

interface AdminBookingsSectionProps {
  bookings: AdminBookingItem[];
  events: EventItem[];
  isLoading: boolean;
  selectedEventId: string;
  selectedStatus: '' | BookingStatus;
  page: number;
  totalPages: number;
  onEventFilterChange: (eventId: string) => void;
  onStatusFilterChange: (status: '' | BookingStatus) => void;
  onPageChange: (page: number) => void;
  onOpenCheckIn: () => void;
  onExportCsv: () => void;
  isExporting?: boolean;
}

export function AdminBookingsSection({
  bookings,
  events,
  isLoading,
  selectedEventId,
  selectedStatus,
  page,
  totalPages,
  onEventFilterChange,
  onStatusFilterChange,
  onPageChange,
  onOpenCheckIn,
  onExportCsv,
  isExporting = false,
}: AdminBookingsSectionProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedBooking, setSelectedBooking] = useState<AdminBookingItem | null>(null);

  const eventOptions = [
    { value: '', label: 'All events' },
    ...events.map((ev) => ({ value: ev.id, label: `${ev.name} (${ev.eventCode})` })),
  ];

  const statusOptions = [
    { value: '', label: 'All statuses' },
    { value: 'confirmed', label: 'Confirmed' },
    { value: 'cancelled', label: 'Cancelled' },
  ];

  const visibleBookings = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return bookings;
    return bookings.filter(
      (b) =>
        b.attendeeName.toLowerCase().includes(q) ||
        b.attendeeEmail.toLowerCase().includes(q) ||
        (b.attendeePhone ?? '').toLowerCase().includes(q) ||
        b.event.name.toLowerCase().includes(q) ||
        b.event.eventCode.toLowerCase().includes(q),
    );
  }, [bookings, searchTerm]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-end gap-2.5">
        <Button variant="secondary" size="sm" onClick={onOpenCheckIn}>
          QR Check-in Scanner
        </Button>
        <Button variant="secondary" size="sm" onClick={onExportCsv} isLoading={isExporting}>
          Export CSV
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-3 rounded-2xl bg-white p-4 ring-1 ring-slate-200/90 shadow-xs sm:grid-cols-12 sm:items-end">
        <div className="sm:col-span-5">
          <Select
            label="Filter by event"
            options={eventOptions}
            value={selectedEventId}
            onChange={(e) => onEventFilterChange(e.target.value)}
          />
        </div>
        <div className="sm:col-span-3">
          <Select
            label="Status"
            options={statusOptions}
            value={selectedStatus}
            onChange={(e) => onStatusFilterChange(e.target.value as '' | BookingStatus)}
          />
        </div>
        <div className="sm:col-span-4 space-y-1.5">
          <label htmlFor="attendee-search" className="block text-xs font-semibold text-slate-700">
            Search attendee
          </label>
          <input
            id="attendee-search"
            type="search"
            placeholder="Name, email, or phone..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="block w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-rose-500 focus:bg-white focus:outline-none"
          />
        </div>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-16">
          <Spinner size="lg" className="text-rose-600" />
        </div>
      ) : visibleBookings.length === 0 ? (
        <EmptyState
          title="No bookings found"
          description="No attendee bookings match the selected event or status filters."
        />
      ) : (
        <>
          <div className="overflow-x-auto rounded-2xl bg-white ring-1 ring-slate-200/90 shadow-xs">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-5 py-3.5">Attendee</th>
                  <th className="px-5 py-3.5">Contact</th>
                  <th className="px-5 py-3.5">Event</th>
                  <th className="px-5 py-3.5">Tickets</th>
                  <th className="px-5 py-3.5">Total</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5">Booked At</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {visibleBookings.map((b) => (
                  <tr
                    key={b.id}
                    onClick={() => setSelectedBooking(b)}
                    className="cursor-pointer transition-colors hover:bg-slate-50/80"
                  >
                    <td className="px-5 py-4">
                      <p className="font-semibold text-slate-900">{b.attendeeName}</p>
                      <p className="text-xs text-slate-400">#{b.id.slice(0, 8).toUpperCase()}</p>
                    </td>
                    <td className="px-5 py-4">
                      <p className="text-xs font-medium text-slate-700">{b.attendeeEmail}</p>
                      <p className="text-xs text-slate-500">{b.attendeePhone || 'No phone'}</p>
                    </td>
                    <td className="px-5 py-4">
                      <p className="font-medium text-slate-900">{b.event.name}</p>
                      <p className="text-xs text-slate-500">{b.event.eventCode}</p>
                    </td>
                    <td className="px-5 py-4 font-semibold text-slate-900">{b.tickets}</td>
                    <td className="px-5 py-4 font-bold text-slate-900">
                      {formatPrice(b.totalPrice)}
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge variant={b.status === 'cancelled' ? 'slate' : 'emerald'}>
                          {b.status === 'cancelled' ? 'Cancelled' : 'Confirmed'}
                        </Badge>
                        {b.checkedInAt && <Badge variant="sky">Checked in</Badge>}
                      </div>
                    </td>
                    <td className="px-5 py-4 whitespace-nowrap text-xs text-slate-500">
                      {formatLocalDateTime(b.bookedAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <Pagination page={page} totalPages={totalPages} onPageChange={onPageChange} />
        </>
      )}

      <Modal
        isOpen={Boolean(selectedBooking)}
        onClose={() => setSelectedBooking(null)}
        title="Attendee & Booking Details"
        maxWidthClass="max-w-lg"
      >
        {selectedBooking && (
          <div className="space-y-4">
            <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-rose-600">
                  Pass #{selectedBooking.id.slice(0, 8).toUpperCase()}
                </p>
                <p className="mt-0.5 font-display text-lg font-bold text-slate-900">
                  {selectedBooking.attendeeName}
                </p>
              </div>
              <Badge variant={selectedBooking.status === 'cancelled' ? 'slate' : 'emerald'}>
                {selectedBooking.status === 'cancelled' ? 'Cancelled' : 'Confirmed'}
              </Badge>
            </div>

            <dl className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-4 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-xs font-semibold text-slate-400">Attendee Email</dt>
                <dd className="mt-0.5 font-medium text-slate-900">
                  {selectedBooking.attendeeEmail}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold text-slate-400">Phone Number</dt>
                <dd className="mt-0.5 font-medium text-slate-900">
                  {selectedBooking.attendeePhone || 'Not provided'}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold text-slate-400">Account Holder</dt>
                <dd className="mt-0.5 text-slate-700">
                  {selectedBooking.accountUser.name} ({selectedBooking.accountUser.email})
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold text-slate-400">Booked On</dt>
                <dd className="mt-0.5 text-slate-700">
                  {formatLocalDateTime(selectedBooking.bookedAt)}
                </dd>
              </div>
            </dl>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm">
              <p className="font-semibold text-slate-900">{selectedBooking.event.name}</p>
              <p className="mt-0.5 text-xs text-slate-600">
                {selectedBooking.event.venue} &middot;{' '}
                {formatLocalDateTime(selectedBooking.event.dateTime)}
              </p>
              <div className="mt-3 flex items-center justify-between border-t border-slate-200 pt-2.5">
                <span className="text-slate-600">
                  {selectedBooking.tickets}{' '}
                  {selectedBooking.tickets === 1 ? 'ticket' : 'tickets'}
                </span>
                <span className="font-display text-lg font-extrabold text-slate-900">
                  {formatPrice(selectedBooking.totalPrice)}
                </span>
              </div>
            </div>

            <div className="flex justify-end">
              <Button variant="secondary" onClick={() => setSelectedBooking(null)}>
                Close
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
