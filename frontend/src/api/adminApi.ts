import { AdminAnalytics, AdminBookingItem } from '../types/admin';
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
};
