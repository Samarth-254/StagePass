import { PaginatedResponse } from '../types/api';
import { BookingItem, BookingResponse } from '../types/booking';
import { httpClient } from './httpClient';

export const bookingsApi = {
  async book(eventId: string, tickets: number): Promise<BookingResponse> {
    const { data } = await httpClient.post<BookingResponse>(`/events/${eventId}/book`, {
      tickets,
    });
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
