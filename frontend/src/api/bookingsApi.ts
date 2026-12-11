import { PaginatedResponse } from '../types/api';
import { BookingItem, BookingResponse } from '../types/booking';
import { httpClient } from './httpClient';

export interface BookEventPayload {
  tickets: number;
  attendeeName?: string;
  attendeeEmail?: string;
  attendeePhone?: string;
}

export const bookingsApi = {
  async book(eventId: string, payload: BookEventPayload): Promise<BookingResponse> {
    const { data } = await httpClient.post<BookingResponse>(`/events/${eventId}/book`, payload);
    return data;
  },

  async getMyBookings(page = 1, limit = 10): Promise<PaginatedResponse<BookingItem>> {
    const { data } = await httpClient.get<PaginatedResponse<BookingItem>>('/bookings/me', {
      params: { page, limit },
    });
    return data;
  },

  async cancel(bookingId: string): Promise<BookingResponse> {
    const { data } = await httpClient.post<BookingResponse>(`/bookings/${bookingId}/cancel`);
    return data;
  },
};
