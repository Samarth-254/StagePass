const ERROR_MESSAGE_MAP: Record<string, string> = {
  VALIDATION_ERROR: 'Please check your input and try again.',
  UNAUTHORIZED: 'Your session has expired. Please log in again.',
  FORBIDDEN: 'You do not have permission to perform this action.',
  EMAIL_ALREADY_EXISTS: 'This email is already registered.',
  INVALID_CREDENTIALS: 'Invalid email or password.',
  EVENT_NOT_FOUND: 'This event could not be found.',
  EVENT_CODE_EXISTS: 'An event with this event code already exists.',
  EVENT_ALREADY_STARTED: 'This event has already started.',
  BOOKING_NOT_FOUND: 'This booking could not be found.',
  ALREADY_CANCELLED: 'This booking is already cancelled.',
  INVALID_JSON: 'Invalid request format.',
  PAYLOAD_TOO_LARGE: 'The submitted data is too large.',
};

/**
 * Maps backend API error codes to user-friendly display messages.
 */
export function getFriendlyErrorMessage(code?: string, serverMessage?: string): string {
  if (code === 'INSUFFICIENT_SEATS' && serverMessage) {
    return serverMessage;
  }
  if (code && ERROR_MESSAGE_MAP[code]) {
    return ERROR_MESSAGE_MAP[code];
  }
  return serverMessage || 'Something went wrong. Please try again.';
}
