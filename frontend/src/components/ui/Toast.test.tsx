import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ToastProvider, useToast } from './Toast';

function ToastTrigger() {
  const { showToast } = useToast();
  return (
    <button type="button" onClick={() => showToast('Hello top right', 'info')}>
      Trigger
    </button>
  );
}

describe('ToastProvider', () => {
  it('positions notifications at the top-right', () => {
    render(
      <ToastProvider>
        <ToastTrigger />
      </ToastProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Trigger' }));
    const toast = screen.getByRole('status');
    const container = toast.parentElement;
    expect(container?.className).toContain('top-');
    expect(container?.className).toContain('right-4');
    expect(container?.className).not.toContain('bottom-');
  });
});
