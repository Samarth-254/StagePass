import { EventItem } from '../types/event';

export type EventDisplayStatus = 'AVAILABLE' | 'LOW' | 'SOLD_OUT' | 'STARTED';

/**
 * Pure display-status helper for event cards, badges, and booking button state.
 */
export function getEventStatus(
  event: Pick<EventItem, 'dateTime' | 'totalSeats' | 'seatsAvailable'>,
  now: Date = new Date(),
): EventDisplayStatus {
  if (new Date(event.dateTime).getTime() <= now.getTime()) {
    return 'STARTED';
  }
  if (event.seatsAvailable <= 0) {
    return 'SOLD_OUT';
  }
  if (event.seatsAvailable <= 5 || event.seatsAvailable <= event.totalSeats * 0.1) {
    return 'LOW';
  }
  return 'AVAILABLE';
}
