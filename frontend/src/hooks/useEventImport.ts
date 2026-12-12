import { useMutation, useQueryClient } from '@tanstack/react-query';
import { eventImportApi } from '../api/eventImportApi';
import { CreateEventPayload } from '../types/event';

export function useImportPreview() {
  return useMutation({
    mutationFn: (file: File) => eventImportApi.preview(file),
  });
}

export function useImportConfirm() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (events: CreateEventPayload[]) => eventImportApi.confirm(events),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['events'] });
      void queryClient.invalidateQueries({ queryKey: ['events-search'] });
      void queryClient.invalidateQueries({ queryKey: ['admin-analytics'] });
    },
  });
}
