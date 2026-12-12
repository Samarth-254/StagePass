import { AdminAnalytics, AdminBookingItem, CheckInBookingResult } from '../types/admin';
import { PaginatedResponse } from '../types/api';
import { BookingStatus } from '../types/booking';
import { httpClient } from './httpClient';

export interface AdminBookingsParams {
  eventId?: string;
  status?: BookingStatus;
  page?: number;
  limit?: number;
}

export const adminApi = {
  async getAnalytics(): Promise<{ analytics: AdminAnalytics }> {
    const { data } = await httpClient.get<{ analytics: AdminAnalytics }>('/admin/analytics');
    return data;
  },

  async listBookings(params: AdminBookingsParams = {}): Promise<PaginatedResponse<AdminBookingItem>> {
    const cleanParams = Object.fromEntries(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== ''),
    );
    const { data } = await httpClient.get<PaginatedResponse<AdminBookingItem>>('/admin/bookings', {
      params: cleanParams,
    });
    return data;
  },

  async checkIn(code: string): Promise<{ booking: CheckInBookingResult }> {
    const { data } = await httpClient.post<{ booking: CheckInBookingResult }>(
      '/admin/bookings/check-in',
      { code },
    );
    return data;
  },

  async exportBookingsCsv(params: Pick<AdminBookingsParams, 'eventId' | 'status'> = {}): Promise<Blob> {
    const cleanParams = Object.fromEntries(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== ''),
    );
    const { data } = await httpClient.get<Blob>('/admin/bookings/export', {
      params: cleanParams,
      responseType: 'blob',
    });
    return data;
  },
};
