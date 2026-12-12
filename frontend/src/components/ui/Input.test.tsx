import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Input } from './Input';

describe('Input password visibility toggle', () => {
  it('toggles password visibility when showPasswordToggle is enabled', () => {
    render(
      <Input
        label="Password"
        type="password"
        showPasswordToggle
        value="secret123"
        onChange={() => {}}
      />,
    );

    const input = screen.getByLabelText('Password') as HTMLInputElement;
    expect(input.type).toBe('password');

    const showBtn = screen.getByRole('button', { name: 'Show password' });
    fireEvent.click(showBtn);
    expect(input.type).toBe('text');

    const hideBtn = screen.getByRole('button', { name: 'Hide password' });
    fireEvent.click(hideBtn);
    expect(input.type).toBe('password');
  });
});
