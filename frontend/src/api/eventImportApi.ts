import { CreateEventPayload } from '../types/event';
import { ImportConfirmResult, ImportPreviewResult } from '../types/eventImport';
import { httpClient } from './httpClient';

export const eventImportApi = {
  async preview(file: File): Promise<ImportPreviewResult> {
    const formData = new FormData();
    formData.append('file', file);
    const { data } = await httpClient.post<ImportPreviewResult>(
      '/events/import/preview',
      formData,
    );
    return data;
  },

  async confirm(events: CreateEventPayload[]): Promise<ImportConfirmResult> {
    const { data } = await httpClient.post<ImportConfirmResult>('/events/import/confirm', {
      events,
    });
    return data;
  },
};
