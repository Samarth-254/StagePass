import React, { useContext, useEffect, useState } from 'react';
import { z } from 'zod';
import { AuthContext } from '../../context/AuthContext';
import { EventItem } from '../../types/event';
import { formatLocalDateTime, formatPrice } from '../../utils/format';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Modal } from '../ui/Modal';
import { TicketStepper } from './TicketStepper';

export interface AttendeeDetails {
  name: string;
  email: string;
  phone: string;
}

const attendeeSchema = z.object({
  name: z.string().trim().min(2, 'Enter attendee full name'),
  email: z.string().trim().email('Enter a valid email address'),
  phone: z
    .string()
    .trim()
    .regex(/^[0-9+\-\s]{10,15}$/, 'Enter a valid 10-digit phone number'),
});

interface BookModalProps {
  event: EventItem | null;
  isOpen: boolean;
  isSubmitting: boolean;
  onClose: () => void;
  onConfirm: (tickets: number, attendee: AttendeeDetails) => void;
}

export function BookModal({
  event,
  isOpen,
  isSubmitting,
  onClose,
  onConfirm,
}: BookModalProps) {
  const auth = useContext(AuthContext);
  const [tickets, setTickets] = useState(1);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [errors, setErrors] = useState<Partial<Record<keyof AttendeeDetails, string>>>({});

  useEffect(() => {
    if (isOpen) {
      setTickets(1);
      setName(auth?.user?.name ?? '');
      setEmail(auth?.user?.email ?? '');
      setPhone('');
      setErrors({});
    }
  }, [isOpen, event?.id, auth?.user?.name, auth?.user?.email]);

  if (!event) {
    return null;
  }

  const totalAmount = event.ticketPrice * tickets;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    const parsed = attendeeSchema.safeParse({ name, email, phone });
    if (!parsed.success) {
      const nextErrors: Partial<Record<keyof AttendeeDetails, string>> = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] as keyof AttendeeDetails;
        if (!nextErrors[key]) nextErrors[key] = issue.message;
      }
      setErrors(nextErrors);
      return;
    }

    setErrors({});
    onConfirm(tickets, parsed.data);
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Select Tickets" maxWidthClass="max-w-lg">
      <form onSubmit={handleSubmit} className="max-h-[75vh] space-y-4 overflow-y-auto pr-1" noValidate>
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

        <div className="space-y-3 border-t border-slate-100 pt-4">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Attendee Details
          </p>
          <Input
            label="Full name"
            type="text"
            placeholder="Aarav Sharma"
            value={name}
            disabled={isSubmitting}
            onChange={(e) => setName(e.target.value)}
            error={errors.name}
          />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input
              label="Email address"
              type="email"
              placeholder="you@example.com"
              value={email}
              disabled={isSubmitting}
              onChange={(e) => setEmail(e.target.value)}
              error={errors.email}
            />
            <Input
              label="Phone number"
              type="tel"
              placeholder="9876543210"
              value={phone}
              disabled={isSubmitting}
              onChange={(e) => setPhone(e.target.value)}
              error={errors.phone}
            />
          </div>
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
            type="submit"
            variant="primary"
            isLoading={isSubmitting}
            disabled={isSubmitting}
          >
            {isSubmitting ? 'Confirming...' : 'Confirm booking'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
