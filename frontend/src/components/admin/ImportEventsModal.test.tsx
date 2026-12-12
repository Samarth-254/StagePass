import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ImportEventsModal } from './ImportEventsModal';

describe('ImportEventsModal', () => {
  it('disables Analyze button until a valid file is chosen and shows loading state', async () => {
    const user = userEvent.setup();
    const onPreview = vi.fn().mockResolvedValue({
      rows: [
        {
          index: 0,
          status: 'valid',
          codeGenerated: true,
          errors: [],
          event: {
            eventCode: 'CON-270115',
            name: 'Future Concert',
            venue: 'Mumbai',
            category: 'concert',
            dateTime: '2027-01-15T12:30:00.000Z',
            ticketPrice: 500,
            totalSeats: 100,
          },
        },
        {
          index: 1,
          status: 'invalid',
          codeGenerated: false,
          errors: [{ field: 'dateTime', code: 'VALIDATION_ERROR', message: 'Must be in future' }],
          event: {
            eventCode: 'BAD-01',
            name: 'Past Show',
            venue: 'Delhi',
            category: 'theatre',
            dateTime: '',
            ticketPrice: 100,
            totalSeats: 50,
          },
        },
      ],
      summary: { total: 2, valid: 1, invalid: 1 },
    });
    const onConfirm = vi.fn().mockResolvedValue({
      results: [{ index: 0, status: 'created' }],
      summary: { created: 1, failed: 0 },
    });

    const { rerender } = render(
      <ImportEventsModal
        isOpen
        onClose={vi.fn()}
        onPreview={onPreview}
        onConfirm={onConfirm}
        isPreviewing={false}
        isConfirming={false}
      />,
    );

    const analyzeBtn = screen.getByRole('button', { name: /analyze document/i });
    expect(analyzeBtn).toBeDisabled();

    const fileInput = screen.getByLabelText(/upload pdf or image/i);
    const pdf = new File(['%PDF-1.4'], 'events.pdf', { type: 'application/pdf' });
    await user.upload(fileInput, pdf);

    expect(analyzeBtn).toBeEnabled();

    rerender(
      <ImportEventsModal
        isOpen
        onClose={vi.fn()}
        onPreview={onPreview}
        onConfirm={onConfirm}
        isPreviewing
        isConfirming={false}
      />,
    );
    expect(screen.getByText(/analyzing document/i)).toBeInTheDocument();

    rerender(
      <ImportEventsModal
        isOpen
        onClose={vi.fn()}
        onPreview={onPreview}
        onConfirm={onConfirm}
        isPreviewing={false}
        isConfirming={false}
      />,
    );

    await user.click(analyzeBtn);

    // Review step: summary + error + generated hint
    expect(await screen.findByText(/1 valid, 1 need attention/i)).toBeInTheDocument();
    expect(screen.getByText(/must be in future/i)).toBeInTheDocument();
    expect(screen.getByText(/generated/i)).toBeInTheDocument();

    const confirmBtn = screen.getByRole('button', { name: /import 1 selected/i });
    expect(confirmBtn).toBeEnabled();

    // Uncheck the valid row -> confirm button disabled
    const checkboxes = screen.getAllByRole('checkbox');
    await user.click(checkboxes[0]);
    expect(screen.getByRole('button', { name: /import 0 selected/i })).toBeDisabled();

    // Re-check and confirm
    await user.click(checkboxes[0]);
    await user.click(screen.getByRole('button', { name: /import 1 selected/i }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(await screen.findByText(/1 created/i)).toBeInTheDocument();
  });
});
