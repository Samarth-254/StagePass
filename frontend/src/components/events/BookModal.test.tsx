import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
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
  it('updates live total and submits selected ticket count', async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();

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

    await user.click(screen.getByRole('button', { name: /increase tickets/i }));
    expect(screen.getByText(/2 ×/)).toBeInTheDocument();
    expect(screen.getByText(/1,000/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /confirm booking/i }));
    expect(onConfirm).toHaveBeenCalledWith(2);
  });

  it('locks the confirm button and stepper while booking is in flight', () => {
    render(
      <BookModal
        event={sampleEvent}
        isOpen={true}
        isSubmitting={true}
        onClose={vi.fn()}
        onConfirm={vi.fn()}
      />,
    );

    expect(screen.getByRole('button', { name: /confirming|confirm booking/i })).toBeDisabled();
    expect(screen.getByRole('button', { name: /increase tickets/i })).toBeDisabled();
    expect(screen.getByRole('button', { name: /decrease tickets/i })).toBeDisabled();
  });
});
