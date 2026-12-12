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
  ALREADY_CHECKED_IN: 'This ticket has already been checked in.',
  IDEMPOTENCY_KEY_REUSED: 'This booking request key was already used for a different selection.',
  INVALID_JSON: 'Invalid request format.',
  INVALID_CURSOR: 'Pagination cursor is invalid. Refreshing the list.',
  PAYLOAD_TOO_LARGE: 'The submitted data is too large.',
  EXTRACTION_NOT_CONFIGURED:
    'Document import is not configured on the server. Add GEMINI_API_KEY in backend/.env to enable it.',
  EXTRACTION_FAILED: 'Could not extract events from this document. Please check the file and retry.',
  EXTRACTION_TIMEOUT: 'Document analysis timed out. Please try again with a smaller or clearer file.',
  NO_EVENTS_FOUND: 'No events were found in the uploaded document.',
  FILE_REQUIRED: 'Please select a PDF, PNG, or JPEG file to upload.',
  UNSUPPORTED_FILE_TYPE: 'Unsupported file type. Please upload a PDF, PNG, or JPEG file.',
  FILE_TOO_LARGE: 'File size must not exceed 10 MB.',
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
