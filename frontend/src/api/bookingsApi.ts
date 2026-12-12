import { PaginatedResponse } from '../types/api';
import { BookingItem, BookingResponse } from '../types/booking';
import { httpClient } from './httpClient';

export interface BookEventPayload {
  tickets: number;
  attendeeName?: string;
  attendeeEmail?: string;
  attendeePhone?: string;
  verificationToken?: string;
  idempotencyKey?: string;
}

export const bookingsApi = {
  async sendOtp(eventId: string, email: string): Promise<{ sent: boolean }> {
    const { data } = await httpClient.post<{ sent: boolean }>('/bookings/send-otp', {
      eventId,
      email,
    });
    return data;
  },

  async verifyOtp(
    eventId: string,
    email: string,
    code: string,
  ): Promise<{ verified: boolean; verificationToken: string }> {
    const { data } = await httpClient.post<{ verified: boolean; verificationToken: string }>(
      '/bookings/verify-otp',
      { eventId, email, code },
    );
    return data;
  },

  async book(eventId: string, payload: BookEventPayload): Promise<BookingResponse> {
    const { idempotencyKey, ...body } = payload;
    const { data } = await httpClient.post<BookingResponse>(
      `/events/${eventId}/book`,
      body,
      idempotencyKey ? { headers: { 'Idempotency-Key': idempotencyKey } } : undefined,
    );
    return data;
  },

  async getMyBookings(page = 1, limit = 10): Promise<PaginatedResponse<BookingItem>> {
    const { data } = await httpClient.get<PaginatedResponse<BookingItem>>('/bookings/me', {
      params: { page, limit },
    });
    return data;
  },

  async getMyBookingsByCursor(cursor?: string, limit = 20): Promise<PaginatedResponse<BookingItem>> {
    const { data } = await httpClient.get<PaginatedResponse<BookingItem>>('/bookings/me', {
      params: cursor ? { cursor, limit } : { limit },
    });
    return data;
  },

  async cancel(bookingId: string): Promise<BookingResponse> {
    const { data } = await httpClient.post<BookingResponse>(`/bookings/${bookingId}/cancel`);
    return data;
  },
};
