import { describe, expect, it } from 'vitest';
import { getEventStatus } from './eventStatus';

describe('getEventStatus', () => {
  const now = new Date('2026-06-01T12:00:00.000Z');
  const future = '2026-06-10T12:00:00.000Z';
  const past = '2026-05-01T12:00:00.000Z';

  it('returns STARTED when dateTime is in the past or equal to now', () => {
    expect(
      getEventStatus({ dateTime: past, totalSeats: 100, seatsAvailable: 50 }, now),
    ).toBe('STARTED');
    expect(
      getEventStatus({ dateTime: now.toISOString(), totalSeats: 100, seatsAvailable: 0 }, now),
    ).toBe('STARTED');
  });

  it('returns SOLD_OUT when upcoming and seatsAvailable is 0', () => {
    expect(
      getEventStatus({ dateTime: future, totalSeats: 100, seatsAvailable: 0 }, now),
    ).toBe('SOLD_OUT');
  });

  it('returns LOW when seatsAvailable <= 5 or <= 10% of totalSeats', () => {
    expect(
      getEventStatus({ dateTime: future, totalSeats: 200, seatsAvailable: 5 }, now),
    ).toBe('LOW');
    expect(
      getEventStatus({ dateTime: future, totalSeats: 100, seatsAvailable: 10 }, now),
    ).toBe('LOW');
  });

  it('returns AVAILABLE when upcoming and seats exceed low thresholds', () => {
    expect(
      getEventStatus({ dateTime: future, totalSeats: 100, seatsAvailable: 11 }, now),
    ).toBe('AVAILABLE');
  });
});
