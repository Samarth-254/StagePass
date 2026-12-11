import { useEffect, useState } from 'react';
import { EventItem } from '../../types/event';
import { formatLocalDateTime, formatPrice } from '../../utils/format';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';
import { TicketStepper } from './TicketStepper';

interface BookModalProps {
  event: EventItem | null;
  isOpen: boolean;
  isSubmitting: boolean;
  onClose: () => void;
  onConfirm: (tickets: number) => void;
}

export function BookModal({
  event,
  isOpen,
  isSubmitting,
  onClose,
  onConfirm,
}: BookModalProps) {
  const [tickets, setTickets] = useState(1);

  useEffect(() => {
    if (isOpen) {
      setTickets(1);
    }
  }, [isOpen, event?.id]);

  if (!event) {
    return null;
  }

  const totalAmount = event.ticketPrice * tickets;

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Book Tickets">
      <div className="space-y-5">
        <div className="rounded-xl bg-slate-50 p-4 ring-1 ring-slate-200/70">
          <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
            {event.eventCode}
          </p>
          <h3 className="mt-1 text-base font-bold text-slate-900">{event.name}</h3>
          <p className="mt-1 text-sm text-slate-600">
            {event.venue} &middot; {formatLocalDateTime(event.dateTime)}
          </p>
          <p className="mt-1.5 text-xs font-medium text-slate-500">
            {event.seatsAvailable} seats available
          </p>
        </div>

        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-slate-900">Number of tickets</p>
            <p className="text-xs text-slate-500">Max {event.seatsAvailable} per booking</p>
          </div>
          <TicketStepper
            value={tickets}
            max={event.seatsAvailable}
            disabled={isSubmitting}
            onChange={setTickets}
          />
        </div>

        <div className="flex items-center justify-between border-t border-slate-100 pt-4">
          <span className="text-sm text-slate-600">
            {tickets} × {formatPrice(event.ticketPrice)}
          </span>
          <span className="text-lg font-bold text-slate-900">{formatPrice(totalAmount)}</span>
        </div>

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button
            variant="primary"
            isLoading={isSubmitting}
            disabled={isSubmitting}
            onClick={() => onConfirm(tickets)}
          >
            {isSubmitting ? 'Confirming...' : 'Confirm booking'}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
