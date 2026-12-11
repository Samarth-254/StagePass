import React, { useEffect, useState } from 'react';
import { ApiClientError } from '../../api/httpClient';
import {
  CreateEventPayload,
  EventCategory,
  EventItem,
  UpdateEventPayload,
} from '../../types/event';
import { CATEGORY_LABELS, EVENT_CATEGORIES } from '../../utils/constants';
import { toDateTimeLocalValue, toIsoWithOffset } from '../../utils/format';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Modal } from '../ui/Modal';
import { Select } from '../ui/Select';

interface EventFormProps {
  isOpen: boolean;
  editingEvent: EventItem | null;
  isSubmitting: boolean;
  onClose: () => void;
  onCreate: (payload: CreateEventPayload) => Promise<void>;
  onUpdate: (id: string, payload: UpdateEventPayload) => Promise<void>;
}

const CATEGORY_OPTIONS = EVENT_CATEGORIES.map((cat) => ({
  value: cat,
  label: CATEGORY_LABELS[cat],
}));

export function EventForm({
  isOpen,
  editingEvent,
  isSubmitting,
  onClose,
  onCreate,
  onUpdate,
}: EventFormProps) {
  const isEdit = Boolean(editingEvent);

  const [eventCode, setEventCode] = useState('');
  const [name, setName] = useState('');
  const [venue, setVenue] = useState('');
  const [category, setCategory] = useState<EventCategory>('concert');
  const [dateTime, setDateTime] = useState('');
  const [ticketPrice, setTicketPrice] = useState('0');
  const [totalSeats, setTotalSeats] = useState('100');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setFieldErrors({});
    setFormError(null);

    if (editingEvent) {
      setEventCode(editingEvent.eventCode);
      setName(editingEvent.name);
      setVenue(editingEvent.venue);
      setCategory(editingEvent.category);
      setDateTime(toDateTimeLocalValue(editingEvent.dateTime));
      setTicketPrice(String(editingEvent.ticketPrice));
    } else {
      setEventCode('');
      setName('');
      setVenue('');
      setCategory('concert');
      setDateTime('');
      setTicketPrice('499');
      setTotalSeats('100');
    }
  }, [isOpen, editingEvent]);

  const applyServerError = (err: unknown) => {
    if (!(err instanceof ApiClientError)) {
      setFormError('Failed to save event. Please try again.');
      return;
    }

    if (err.code === 'EVENT_CODE_EXISTS') {
      setFieldErrors({ eventCode: err.message });
      return;
    }

    if (err.details && err.details.length > 0) {
      const next: Record<string, string> = {};
      for (const detail of err.details) {
        if (detail.path) {
          next[detail.path] = detail.message;
        }
      }
      if (Object.keys(next).length > 0) {
        setFieldErrors(next);
        return;
      }
    }

    setFormError(err.message);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFieldErrors({});
    setFormError(null);

    const errors: Record<string, string> = {};
    const trimmedCode = eventCode.trim().toUpperCase();
    if (!/^[A-Za-z0-9_-]{2,30}$/.test(trimmedCode)) {
      errors.eventCode = '2-30 characters (letters, numbers, - or _)';
    }
    if (!name.trim()) errors.name = 'Name is required';
    if (!venue.trim()) errors.venue = 'Venue is required';
    if (!dateTime) errors.dateTime = 'Date and time are required';

    const priceNum = Number(ticketPrice);
    if (!Number.isFinite(priceNum) || priceNum < 0) {
      errors.ticketPrice = 'Price must be 0 or greater';
    }

    if (!isEdit) {
      const seatsNum = Number(totalSeats);
      if (!Number.isInteger(seatsNum) || seatsNum < 1 || seatsNum > 100000) {
        errors.totalSeats = 'Total seats must be an integer between 1 and 100,000';
      }
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    try {
      if (isEdit && editingEvent) {
        const payload: UpdateEventPayload = {};
        if (trimmedCode !== editingEvent.eventCode) payload.eventCode = trimmedCode;
        if (name.trim() !== editingEvent.name) payload.name = name.trim();
        if (venue.trim() !== editingEvent.venue) payload.venue = venue.trim();
        if (category !== editingEvent.category) payload.category = category;
        const origLocal = toDateTimeLocalValue(editingEvent.dateTime);
        if (dateTime !== origLocal) payload.dateTime = toIsoWithOffset(dateTime);
        if (priceNum !== editingEvent.ticketPrice) payload.ticketPrice = priceNum;

        if (Object.keys(payload).length === 0) {
          setFormError('No changes detected.');
          return;
        }

        await onUpdate(editingEvent.id, payload);
      } else {
        await onCreate({
          eventCode: trimmedCode,
          name: name.trim(),
          venue: venue.trim(),
          category,
          dateTime: toIsoWithOffset(dateTime),
          ticketPrice: priceNum,
          totalSeats: Number(totalSeats),
        });
      }
    } catch (err) {
      applyServerError(err);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEdit ? `Edit ${editingEvent?.name}` : 'Create New Event'}
    >
      {formError && (
        <div
          role="alert"
          className="mb-4 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm font-medium text-rose-200"
        >
          {formError}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input
            label="Event code"
            placeholder="CON-MUM-01"
            value={eventCode}
            onChange={(e) => setEventCode(e.target.value)}
            error={fieldErrors.eventCode}
          />
          <Select
            label="Category"
            options={CATEGORY_OPTIONS}
            value={category}
            onChange={(e) => setCategory(e.target.value as EventCategory)}
            error={fieldErrors.category}
          />
        </div>

        <Input
          label="Event name"
          placeholder="Indie Monsoon Live"
          value={name}
          onChange={(e) => setName(e.target.value)}
          error={fieldErrors.name}
        />

        <Input
          label="Venue"
          placeholder="NSCI Dome, Mumbai"
          value={venue}
          onChange={(e) => setVenue(e.target.value)}
          error={fieldErrors.venue}
        />

        <Input
          label="Date and time (local)"
          type="datetime-local"
          value={dateTime}
          onChange={(e) => setDateTime(e.target.value)}
          error={fieldErrors.dateTime}
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input
            label="Ticket price (INR)"
            type="number"
            min={0}
            step="0.01"
            value={ticketPrice}
            onChange={(e) => setTicketPrice(e.target.value)}
            error={fieldErrors.ticketPrice}
          />

          {!isEdit && (
            <Input
              label="Total seats"
              type="number"
              min={1}
              max={100000}
              step={1}
              value={totalSeats}
              onChange={(e) => setTotalSeats(e.target.value)}
              error={fieldErrors.totalSeats}
            />
          )}
        </div>

        <div className="flex flex-col-reverse gap-2 border-t border-white/10 pt-4 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button type="submit" isLoading={isSubmitting}>
            {isEdit ? 'Save changes' : 'Create event'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
