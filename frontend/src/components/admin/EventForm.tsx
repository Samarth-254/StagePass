import React, { useEffect, useState } from 'react';
import { eventsApi } from '../../api/eventsApi';
import { ApiClientError } from '../../api/httpClient';
import {
  CreateEventPayload,
  EventCategory,
  EventItem,
  UpdateEventPayload,
} from '../../types/event';
import { CATEGORY_LABELS, EVENT_CATEGORIES } from '../../utils/constants';
import { resolveImageUrl, toDateTimeLocalValue, toIsoWithOffset } from '../../utils/format';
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
  const [imageUrl, setImageUrl] = useState('');
  const [description, setDescription] = useState('');
  const [isUploading, setIsUploading] = useState(false);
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
      setImageUrl(editingEvent.imageUrl ?? '');
      setDescription(editingEvent.description ?? '');
    } else {
      setEventCode('');
      setName('');
      setVenue('');
      setCategory('concert');
      setDateTime('');
      setTicketPrice('499');
      setTotalSeats('100');
      setImageUrl('');
      setDescription('');
    }
  }, [isOpen, editingEvent]);

  const handleImageFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setFieldErrors((prev) => ({ ...prev, imageUrl: '' }));
    setIsUploading(true);
    try {
      const res = await eventsApi.uploadImage(file);
      setImageUrl(res.imageUrl);
    } catch (err) {
      const message =
        err instanceof ApiClientError ? err.message : 'Image upload failed (max 3MB JPEG/PNG/WebP).';
      setFieldErrors((prev) => ({ ...prev, imageUrl: message }));
    } finally {
      setIsUploading(false);
    }
  };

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

    const trimmedImage = imageUrl.trim();
    if (trimmedImage && !trimmedImage.startsWith('/uploads/') && !/^https?:\/\//i.test(trimmedImage)) {
      errors.imageUrl = 'Upload a file or enter an http(s):// image URL';
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    const normalizedImage = trimmedImage || null;
    const normalizedDescription = description.trim() || null;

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
        if (normalizedImage !== (editingEvent.imageUrl ?? null)) payload.imageUrl = normalizedImage;
        if (normalizedDescription !== (editingEvent.description ?? null)) {
          payload.description = normalizedDescription;
        }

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
          imageUrl: normalizedImage,
          description: normalizedDescription,
        });
      }
    } catch (err) {
      applyServerError(err);
    }
  };

  const previewSrc = resolveImageUrl(imageUrl.trim());

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEdit ? `Edit ${editingEvent?.name}` : 'Create New Event'}
      maxWidthClass="max-w-xl"
    >
      {formError && (
        <div
          role="alert"
          className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700"
        >
          {formError}
        </div>
      )}

      <form onSubmit={handleSubmit} className="max-h-[75vh] space-y-4 overflow-y-auto pr-1" noValidate>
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

        <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
          <label className="block text-xs font-semibold text-slate-700">
            Event poster photo
          </label>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <label className="inline-flex cursor-pointer items-center justify-center rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-xs hover:bg-slate-50">
              <span>{isUploading ? 'Uploading...' : 'Upload image'}</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
                disabled={isUploading}
                onChange={handleImageFileChange}
                className="sr-only"
              />
            </label>
            <input
              type="url"
              aria-label="Or paste image URL"
              placeholder="Or paste https://... image URL"
              value={imageUrl}
              onChange={(e) => setImageUrl(e.target.value)}
              className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-rose-500 focus:outline-none"
            />
          </div>
          {fieldErrors.imageUrl && (
            <p className="text-xs font-medium text-red-600">{fieldErrors.imageUrl}</p>
          )}
          {previewSrc && (
            <div className="relative mt-2 h-28 w-full overflow-hidden rounded-lg border border-slate-200">
              <img src={previewSrc} alt="Event poster preview" className="h-full w-full object-cover" />
            </div>
          )}
        </div>

        <div className="space-y-1.5">
          <label htmlFor="event-description" className="block text-xs font-semibold text-slate-700">
            About the event (optional)
          </label>
          <textarea
            id="event-description"
            rows={3}
            maxLength={2000}
            placeholder="Share lineup, schedule, entry rules, or venue highlights..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="block w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-rose-500 focus:outline-none focus:ring-2 focus:ring-rose-500/20"
          />
        </div>

        <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={onClose} disabled={isSubmitting || isUploading}>
            Cancel
          </Button>
          <Button type="submit" isLoading={isSubmitting} disabled={isUploading}>
            {isEdit ? 'Save changes' : 'Create event'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
