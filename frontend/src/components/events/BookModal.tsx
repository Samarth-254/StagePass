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
    <Modal isOpen={isOpen} onClose={onClose} title="Select Tickets">
      <div className="space-y-5">
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
          <p className="text-[11px] font-bold uppercase tracking-widest text-rose-600">
            {event.eventCode}
          </p>
          <h3 className="mt-1 font-display text-lg font-bold text-slate-900">{event.name}</h3>
          <p className="mt-1 text-sm text-slate-600">
            {event.venue} &middot; {formatLocalDateTime(event.dateTime)}
          </p>
          <p className="mt-2 text-xs font-semibold text-emerald-700">
            {event.seatsAvailable} seats available
          </p>
        </div>

        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-slate-900">Number of tickets</p>
            <p className="text-xs text-slate-500">Up to {event.seatsAvailable} per booking</p>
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
          <span className="font-display text-xl font-extrabold text-slate-900">
            {formatPrice(totalAmount)}
          </span>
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
