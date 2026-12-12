import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { bookingsApi } from '../../api/bookingsApi';
import { EventItem } from '../../types/event';
import { BookModal } from './BookModal';

const sampleEvent: EventItem = {
  id: 'e1',
  eventCode: 'CON-1',
  name: 'Indie Monsoon Live',
  venue: 'NSCI Dome, Mumbai',
  category: 'concert',
  dateTime: '2026-07-01T18:00:00.000Z',
  ticketPrice: 500,
  totalSeats: 100,
  seatsAvailable: 4,
};

describe('BookModal', () => {
  it('validates attendee details, sends 6-digit OTP, verifies code, and submits booking', async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();
    vi.spyOn(bookingsApi, 'sendOtp').mockResolvedValueOnce({ sent: true });
    vi.spyOn(bookingsApi, 'verifyOtp').mockResolvedValueOnce({
      verified: true,
      verificationToken: 'verif-tok-123',
    });

    render(
      <BookModal
        event={sampleEvent}
        isOpen={true}
        isSubmitting={false}
        onClose={vi.fn()}
        onConfirm={onConfirm}
      />,
    );

    expect(screen.getByText(/Indie Monsoon Live/)).toBeInTheDocument();
    expect(screen.getByText(/1 ×/)).toBeInTheDocument();

    // Missing attendee fields should block sending OTP
    await user.click(screen.getByRole('button', { name: /send verification code/i }));
    expect(onConfirm).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText(/full name/i), 'Aarav Sharma');
    await user.type(screen.getByLabelText(/email/i), 'aarav@example.com');
    await user.type(screen.getByLabelText(/phone number/i), '9876543210');

    await user.click(screen.getByRole('button', { name: /increase tickets/i }));
    expect(screen.getByText(/2 ×/)).toBeInTheDocument();
    expect(screen.getByText(/1,000/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /send verification code/i }));
    expect(bookingsApi.sendOtp).toHaveBeenCalledWith('e1', 'aarav@example.com');

    const otpInput = await screen.findByLabelText(/6-digit verification code/i);
    await user.type(otpInput, '123456');
    await user.click(screen.getByRole('button', { name: /verify & confirm booking/i }));

    expect(bookingsApi.verifyOtp).toHaveBeenCalledWith('e1', 'aarav@example.com', '123456');
    expect(onConfirm).toHaveBeenCalledWith(2, {
      name: 'Aarav Sharma',
      email: 'aarav@example.com',
      phone: '9876543210',
      verificationToken: 'verif-tok-123',
    });
  });

  it('locks the submit button and stepper while booking is in flight', () => {
    render(
      <BookModal
        event={sampleEvent}
        isOpen={true}
        isSubmitting={true}
        onClose={vi.fn()}
        onConfirm={vi.fn()}
      />,
    );

    expect(screen.getByRole('button', { name: /send verification code/i })).toBeDisabled();
    expect(screen.getByRole('button', { name: /increase tickets/i })).toBeDisabled();
    expect(screen.getByRole('button', { name: /decrease tickets/i })).toBeDisabled();
  });
});
