import { InfiniteData } from '@tanstack/react-query';
import { PaginatedResponse } from '../types/api';
import { BookingItem } from '../types/booking';
import { EventItem } from '../types/event';

export function mergePages<T extends { id: string }>(pages: Array<PaginatedResponse<T>>): T[] {
  const seen = new Set<string>();
  const result: T[] = [];
  for (const page of pages) {
    for (const item of page.data) {
      if (!seen.has(item.id)) {
        seen.add(item.id);
        result.push(item);
      }
    }
  }
  return result;
}

export function patchEventSeats(
  data: InfiniteData<PaginatedResponse<EventItem>> | undefined,
  eventId: string,
  seatsDelta: number,
): InfiniteData<PaginatedResponse<EventItem>> | undefined {
  if (!data) return data;
  return {
    ...data,
    pages: data.pages.map((page) => ({
      ...page,
      data: page.data.map((ev) => {
        if (ev.id !== eventId) return ev;
        const nextSeats = Math.max(0, Math.min(ev.totalSeats, ev.seatsAvailable + seatsDelta));
        return { ...ev, seatsAvailable: nextSeats };
      }),
    })),
  };
}

export function patchBookingCancelled(
  data: InfiniteData<PaginatedResponse<BookingItem>> | undefined,
  bookingId: string,
  cancelledAt: string,
): InfiniteData<PaginatedResponse<BookingItem>> | undefined {
  if (!data) return data;
  return {
    ...data,
    pages: data.pages.map((page) => ({
      ...page,
      data: page.data.map((bk) =>
        bk.id === bookingId
          ? {
              ...bk,
              status: 'cancelled',
              canCancel: false,
              cancelledAt,
            }
          : bk,
      ),
    })),
  };
}
