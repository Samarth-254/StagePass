import { describe, expect, it } from 'vitest';
import { getFriendlyErrorMessage } from './errorMessages';

describe('getFriendlyErrorMessage', () => {
  it('maps known API error codes to user-friendly text', () => {
    expect(getFriendlyErrorMessage('EMAIL_ALREADY_EXISTS')).toMatch(/already registered/i);
    expect(getFriendlyErrorMessage('INVALID_CREDENTIALS')).toMatch(/invalid email or password/i);
    expect(getFriendlyErrorMessage('EVENT_CODE_EXISTS')).toMatch(/event code/i);
    expect(getFriendlyErrorMessage('EVENT_ALREADY_STARTED')).toMatch(/already started/i);
    expect(getFriendlyErrorMessage('ALREADY_CANCELLED')).toMatch(/already cancelled/i);
  });

  it('preserves specific server message for INSUFFICIENT_SEATS when provided', () => {
    expect(getFriendlyErrorMessage('INSUFFICIENT_SEATS', 'Only 3 seats available')).toBe(
      'Only 3 seats available',
    );
  });

  it('falls back to server message or generic message for unknown codes', () => {
    expect(getFriendlyErrorMessage('UNKNOWN_CODE', 'Custom backend error')).toBe(
      'Custom backend error',
    );
    expect(getFriendlyErrorMessage(undefined)).toMatch(/something went wrong/i);
  });
});
