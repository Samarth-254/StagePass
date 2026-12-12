import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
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

export function useCheckInBooking() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (code: string) => adminApi.checkIn(code),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'bookings'] });
    },
  });
}

export function useExportBookingsCsv() {
  return useMutation({
    mutationFn: (params: Pick<AdminBookingsParams, 'eventId' | 'status'>) =>
      adminApi.exportBookingsCsv(params),
  });
}
