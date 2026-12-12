import { describe, expect, it } from 'vitest';
import { getFriendlyErrorMessage } from './errorMessages';

describe('getFriendlyErrorMessage (import error codes)', () => {
  it('maps EXTRACTION_NOT_CONFIGURED and other import codes to friendly messages', () => {
    expect(getFriendlyErrorMessage('EXTRACTION_NOT_CONFIGURED')).toContain('not configured');
    expect(getFriendlyErrorMessage('NO_EVENTS_FOUND')).toContain('No events');
    expect(getFriendlyErrorMessage('EXTRACTION_TIMEOUT')).toContain('timed out');
    expect(getFriendlyErrorMessage('FILE_TOO_LARGE')).toContain('10 MB');
    expect(getFriendlyErrorMessage('UNSUPPORTED_FILE_TYPE')).toContain('PDF, PNG, or JPEG');
  });
});
