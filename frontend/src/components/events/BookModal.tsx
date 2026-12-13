import React, { useContext, useEffect, useState } from 'react';
import { z } from 'zod';
import { bookingsApi } from '../../api/bookingsApi';
import { eventsApi } from '../../api/eventsApi';
import { ApiClientError } from '../../api/httpClient';
import { AuthContext } from '../../context/AuthContext';
import { EventItem } from '../../types/event';
import { formatLocalDateTime, formatPrice } from '../../utils/format';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Modal } from '../ui/Modal';
import { TicketStepper } from './TicketStepper';
import { createIdempotencyKey } from '../../utils/idempotencyKey';

export interface AttendeeDetails {
  name: string;
  email: string;
  phone: string;
  verificationToken?: string;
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
  bookingError?: { code: string; message: string } | null;
  onAvailabilityChange?: () => void;
  onClose: () => void;
  onConfirm: (tickets: number, attendee: AttendeeDetails) => void;
  onIdempotencyKeyChange?: (key: string) => void;
}

export function BookModal({
  event,
  isOpen,
  isSubmitting,
  bookingError = null,
  onAvailabilityChange,
  onClose,
  onConfirm,
  onIdempotencyKeyChange,
}: BookModalProps) {
  const auth = useContext(AuthContext);
  const [step, setStep] = useState<'details' | 'otp'>('details');
  const [tickets, setTickets] = useState(1);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [otpError, setOtpError] = useState<string | null>(null);
  const [localUnavailable, setLocalUnavailable] = useState<{ title: string; message: string } | null>(
    null,
  );
  const [isSendingOtp, setIsSendingOtp] = useState(false);
  const [isVerifyingOtp, setIsVerifyingOtp] = useState(false);
  const [errors, setErrors] = useState<Partial<Record<keyof AttendeeDetails, string>>>({});

  useEffect(() => {
    if (isOpen) {
      setStep('details');
      setTickets(1);
      onIdempotencyKeyChange?.(createIdempotencyKey());
      setName(auth?.user?.name ?? '');
      setEmail(auth?.user?.email ?? '');
      setPhone(auth?.user?.phone ?? '');
      setOtpCode('');
      setOtpError(null);
      setLocalUnavailable(null);
      setErrors({});
    }
  }, [isOpen, event?.id, auth?.user?.name, auth?.user?.email, auth?.user?.phone, onIdempotencyKeyChange]);

  if (!event) {
    return null;
  }

  const totalAmount = event.ticketPrice * tickets;
  const busy = isSubmitting || isSendingOtp || isVerifyingOtp;

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setOtpError(null);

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
    setIsSendingOtp(true);
    try {
      try {
        const { event: freshEvent } = await eventsApi.getById(event.id);
        if (freshEvent.seatsAvailable <= 0) {
          setLocalUnavailable({
            title: 'All Sold Out',
            message: 'Sorry, all tickets for this event have just been booked.',
          });
          onAvailabilityChange?.();
          return;
        }
        if (freshEvent.seatsAvailable < tickets) {
          setOtpError(
            `Only ${freshEvent.seatsAvailable} seat(s) left. Please lower your ticket count.`,
          );
          onAvailabilityChange?.();
          return;
        }
      } catch (checkErr) {
        if (checkErr instanceof ApiClientError && checkErr.status === 404) {
          setLocalUnavailable({
            title: 'Event Unavailable',
            message: checkErr.message,
          });
          onAvailabilityChange?.();
          return;
        }
      }

      await bookingsApi.sendOtp(event.id, parsed.data.email);
      setStep('otp');
    } catch (err) {
      setOtpError(
        err instanceof ApiClientError ? err.message : 'Unable to send verification code.',
      );
    } finally {
      setIsSendingOtp(false);
    }
  };

  const handleVerifyAndConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    setOtpError(null);

    const cleanCode = otpCode.trim();
    if (!/^\d{6}$/.test(cleanCode)) {
      setOtpError('Enter the 6-digit verification code sent to your email.');
      return;
    }

    setIsVerifyingOtp(true);
    try {
      const res = await bookingsApi.verifyOtp(event.id, email.trim(), cleanCode);
      onConfirm(tickets, {
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim(),
        verificationToken: res.verificationToken,
      });
    } catch (err) {
      setOtpError(err instanceof ApiClientError ? err.message : 'Invalid verification code.');
    } finally {
      setIsVerifyingOtp(false);
    }
  };

  const unavailableState =
    localUnavailable ??
    (bookingError
      ? {
          title:
            bookingError.code === 'EVENT_ALREADY_STARTED'
              ? 'Event Already Started'
              : bookingError.code === 'EVENT_NOT_FOUND'
                ? 'Event Unavailable'
                : 'All Sold Out',
          message:
            bookingError.code === 'INSUFFICIENT_SEATS'
              ? bookingError.message || 'Sorry, all tickets for this event have just been booked.'
              : bookingError.message,
        }
      : null);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={
        unavailableState
          ? 'Booking Unavailable'
          : step === 'details'
            ? 'Select Tickets'
            : 'Verify Your Email'
      }
      maxWidthClass="max-w-lg"
    >
      {unavailableState ? (
        <div className="space-y-5 text-center py-2">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-rose-100 text-rose-600">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="h-7 w-7"
              aria-hidden="true"
            >
              <circle cx="12" cy="12" r="10" />
              <line x1="15" y1="9" x2="9" y2="15" />
              <line x1="9" y1="9" x2="15" y2="15" />
            </svg>
          </div>
          <div>
            <h3 className="font-display text-xl font-extrabold text-slate-900">
              {unavailableState.title}
            </h3>
            <p className="mt-1.5 text-sm text-slate-600">{unavailableState.message}</p>
          </div>
          <Button variant="primary" onClick={onClose} className="w-full">
            Back to Events
          </Button>
        </div>
      ) : step === 'details' ? (
        <form onSubmit={handleSendOtp} className="max-h-[75vh] space-y-4 overflow-y-auto pr-1" noValidate>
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
              disabled={busy}
              onChange={(nextTickets) => {
                setTickets(nextTickets);
                onIdempotencyKeyChange?.(createIdempotencyKey());
              }}
            />
          </div>

          <div className="space-y-3 border-t border-slate-100 pt-4">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Attendee Details
            </p>
            <Input
              label="Full name"
              type="text"
              required
              placeholder="Aarav Sharma"
              value={name}
              disabled={busy}
              onChange={(e) => setName(e.target.value)}
              error={errors.name}
            />
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Input
                label="Email address"
                type="email"
                required
                placeholder="you@example.com"
                value={email}
                disabled={busy}
                onChange={(e) => setEmail(e.target.value)}
                error={errors.email}
              />
              <Input
                label="Phone number"
                type="tel"
                required
                placeholder="9876543210"
                value={phone}
                disabled={busy}
                onChange={(e) => setPhone(e.target.value)}
                error={errors.phone}
              />
            </div>
          </div>

          {otpError && (
            <p role="alert" className="text-xs font-medium text-red-600">
              {otpError}
            </p>
          )}

          <div className="flex items-center justify-between border-t border-slate-100 pt-4">
            <span className="text-sm text-slate-600">
              {tickets} × {formatPrice(event.ticketPrice)}
            </span>
            <span className="font-display text-xl font-extrabold text-slate-900">
              {formatPrice(totalAmount)}
            </span>
          </div>

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="secondary" onClick={onClose} disabled={busy}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" isLoading={isSendingOtp} disabled={busy}>
              {isSendingOtp ? 'Sending code...' : 'Send Verification Code'}
            </Button>
          </div>
        </form>
      ) : (
        <form onSubmit={handleVerifyAndConfirm} className="space-y-5" noValidate>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
            We sent a 6-digit verification code to{' '}
            <span className="font-semibold text-slate-900">{email}</span>. Enter it below to lock
            in your {tickets} {tickets === 1 ? 'ticket' : 'tickets'} ({formatPrice(totalAmount)}).
          </div>

          <Input
            label="6-digit verification code"
            type="text"
            inputMode="numeric"
            maxLength={6}
            placeholder="123456"
            value={otpCode}
            disabled={busy}
            onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
            error={otpError ?? undefined}
          />

          <div className="flex items-center justify-between text-xs">
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setStep('details');
                setOtpError(null);
              }}
              className="font-semibold text-slate-500 hover:text-slate-900"
            >
              ← Edit attendee details
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={handleSendOtp}
              className="font-semibold text-rose-600 hover:text-rose-500"
            >
              Resend code
            </button>
          </div>

          <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
            <Button variant="secondary" onClick={onClose} disabled={busy}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              isLoading={isVerifyingOtp || isSubmitting}
              disabled={busy}
            >
              {isVerifyingOtp || isSubmitting ? 'Confirming...' : 'Verify & Confirm booking'}
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
}
