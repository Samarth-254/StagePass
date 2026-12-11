import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { BookingItem } from '../../types/booking';
import { BookingCard } from './BookingCard';

const baseBooking: BookingItem = {
  id: 'b1',
  eventId: 'e1',
  userId: 'u1',
  tickets: 2,
  totalPrice: 1000,
  status: 'confirmed',
  bookedAt: '2026-06-01T10:00:00.000Z',
  canCancel: true,
  event: {
    id: 'e1',
    name: 'Indie Monsoon Live',
    eventCode: 'CON-MUM-01',
    venue: 'NSCI Dome, Mumbai',
    dateTime: '2026-07-01T18:00:00.000Z',
  },
};

describe('BookingCard', () => {
  it('renders Cancel button when canCancel is true and calls onCancel', async () => {
    const user = userEvent.setup();
    const onCancel = vi.fn();

    render(<BookingCard booking={baseBooking} onCancel={onCancel} />);

    const cancelBtn = screen.getByRole('button', { name: /cancel/i });
    expect(cancelBtn).toBeInTheDocument();

    await user.click(cancelBtn);
    expect(onCancel).toHaveBeenCalledWith(baseBooking);
  });

  it('does NOT render Cancel button when canCancel is false', () => {
    render(
      <BookingCard
        booking={{ ...baseBooking, status: 'cancelled', canCancel: false }}
        onCancel={vi.fn()}
      />,
    );

    expect(screen.queryByRole('button', { name: /cancel/i })).not.toBeInTheDocument();
    expect(screen.getByText(/cancelled/i)).toBeInTheDocument();
  });
});
