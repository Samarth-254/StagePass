import { useQuery } from '@tanstack/react-query';
import { adminApi, AdminBookingsParams } from '../api/adminApi';

export function useAdminAnalytics() {
  return useQuery({
    queryKey: ['admin', 'analytics'],
    queryFn: () => adminApi.getAnalytics(),
  });
}

export function useAdminBookings(params: AdminBookingsParams) {
  return useQuery({
    queryKey: ['admin', 'bookings', params],
    queryFn: () => adminApi.listBookings(params),
  });
}
