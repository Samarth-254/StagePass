import React, { useEffect, useState } from 'react';
import { ApiClientError } from '../../api/httpClient';
import { EventItem } from '../../types/event';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Modal } from '../ui/Modal';

interface AddSeatsModalProps {
  event: EventItem | null;
  isOpen: boolean;
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (eventId: string, seats: number) => Promise<void>;
}

export function AddSeatsModal({
  event,
  isOpen,
  isSubmitting,
  onClose,
  onSubmit,
}: AddSeatsModalProps) {
  const [seats, setSeats] = useState('10');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setSeats('10');
      setError(null);
    }
  }, [isOpen, event?.id]);

  if (!event) {
    return null;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const parsed = Number(seats);
    if (!Number.isInteger(parsed) || parsed < 1 || parsed > 10000) {
      setError('Enter a whole number between 1 and 10,000.');
      return;
    }

    try {
      await onSubmit(event.id, parsed);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to add seats.');
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Add Seats" maxWidthClass="max-w-md">
      <p className="mb-4 text-sm text-slate-600">
        Increase capacity for <span className="font-semibold text-slate-900">{event.name}</span>{' '}
        (currently {event.seatsAvailable} / {event.totalSeats} available).
      </p>

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <Input
          label="Additional seats (1–10,000)"
          type="number"
          min={1}
          max={10000}
          step={1}
          value={seats}
          onChange={(e) => setSeats(e.target.value)}
          error={error ?? undefined}
        />

        <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button type="submit" isLoading={isSubmitting}>
            Add seats
          </Button>
        </div>
      </form>
    </Modal>
  );
}
