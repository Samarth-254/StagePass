import { InfiniteData } from '@tanstack/react-query';
import { describe, expect, it } from 'vitest';
import { PaginatedResponse } from '../types/api';
import { BookingItem } from '../types/booking';
import { EventItem } from '../types/event';
import { mergePages, patchBookingCancelled, patchEventSeats } from './infiniteCache';

describe('infiniteCache helpers', () => {
  it('flattens pages and dedupes items by id preserving first-seen order', () => {
    const pages: Array<PaginatedResponse<{ id: string; name: string }>> = [
      {
        data: [
          { id: '1', name: 'A' },
          { id: '2', name: 'B' },
        ],
        pagination: { page: 1, limit: 2, total: 3, totalPages: 2 },
        nextCursor: 'c1',
        hasMore: true,
      },
      {
        data: [
          { id: '2', name: 'B-dup' },
          { id: '3', name: 'C' },
        ],
        pagination: { page: null, limit: 2, total: 3, totalPages: null },
        nextCursor: null,
        hasMore: false,
      },
    ];

    expect(mergePages(pages)).toEqual([
      { id: '1', name: 'A' },
      { id: '2', name: 'B' },
      { id: '3', name: 'C' },
    ]);
    expect(mergePages([])).toEqual([]);
  });

  it('patches event seatsAvailable across infinite pages without mutating', () => {
    const original: InfiniteData<PaginatedResponse<EventItem>> = {
      pageParams: [undefined],
      pages: [
        {
          data: [
            {
              id: 'ev-1',
              eventCode: 'C1',
              name: 'Concert',
              venue: 'Mumbai',
              category: 'concert',
              dateTime: '2027-01-01T10:00:00.000Z',
              ticketPrice: 500,
              totalSeats: 10,
              seatsAvailable: 5,
            },
          ],
          pagination: { page: 1, limit: 20, total: 1, totalPages: 1 },
          nextCursor: null,
          hasMore: false,
        },
      ],
    };

    const updated = patchEventSeats(original, 'ev-1', -2);
    expect(updated?.pages[0].data[0].seatsAvailable).toBe(3);
    expect(original.pages[0].data[0].seatsAvailable).toBe(5);
  });

  it('patches cancelled booking status and canCancel across infinite pages', () => {
    const original: InfiniteData<PaginatedResponse<BookingItem>> = {
      pageParams: [undefined],
      pages: [
        {
          data: [
            {
              id: 'bk-1',
              eventId: 'ev-1',
              userId: 'u-1',
              tickets: 2,
              totalPrice: 1000,
              status: 'confirmed',
              bookedAt: '2026-12-12T10:00:00.000Z',
              cancelledAt: null,
              canCancel: true,
            },
          ],
          pagination: { page: 1, limit: 20, total: 1, totalPages: 1 },
          nextCursor: null,
          hasMore: false,
        },
      ],
    };

    const updated = patchBookingCancelled(original, 'bk-1', '2026-12-12T11:00:00.000Z');
    expect(updated?.pages[0].data[0].status).toBe('cancelled');
    expect(updated?.pages[0].data[0].canCancel).toBe(false);
    expect(updated?.pages[0].data[0].cancelledAt).toBe('2026-12-12T11:00:00.000Z');
    expect(original.pages[0].data[0].status).toBe('confirmed');
  });
});
