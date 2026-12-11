import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { TicketStepper } from './TicketStepper';

describe('TicketStepper', () => {
  it('disables decrement at 1 and increment at max', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();

    const { rerender } = render(<TicketStepper value={1} max={3} onChange={onChange} />);

    const decBtn = screen.getByRole('button', { name: /decrease tickets/i });
    const incBtn = screen.getByRole('button', { name: /increase tickets/i });

    expect(decBtn).toBeDisabled();
    expect(incBtn).toBeEnabled();

    await user.click(incBtn);
    expect(onChange).toHaveBeenCalledWith(2);

    rerender(<TicketStepper value={3} max={3} onChange={onChange} />);
    expect(incBtn).toBeDisabled();
    expect(decBtn).toBeEnabled();

    await user.click(decBtn);
    expect(onChange).toHaveBeenCalledWith(2);
  });

  it('clamps typed integer input within 1..max', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();

    render(<TicketStepper value={1} max={5} onChange={onChange} />);
    const input = screen.getByRole('spinbutton', { name: /tickets/i });

    await user.clear(input);
    await user.type(input, '9');
    expect(onChange).toHaveBeenLastCalledWith(5);
  });
});
