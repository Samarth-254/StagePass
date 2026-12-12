import { PaginatedResponse } from '../types/api';
import {
  CreateEventPayload,
  EventItem,
  EventSearchParams,
  UpdateEventPayload,
} from '../types/event';
import { httpClient } from './httpClient';

export const eventsApi = {
  async list(page = 1, limit = 12): Promise<PaginatedResponse<EventItem>> {
    const { data } = await httpClient.get<PaginatedResponse<EventItem>>('/events', {
      params: { page, limit },
    });
    return data;
  },

  async listByCursor(cursor?: string, limit = 20): Promise<PaginatedResponse<EventItem>> {
    const { data } = await httpClient.get<PaginatedResponse<EventItem>>('/events', {
      params: cursor ? { cursor, limit } : { limit },
    });
    return data;
  },

  async search(params: EventSearchParams): Promise<PaginatedResponse<EventItem>> {
    const cleanParams = Object.fromEntries(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== ''),
    );
    const { data } = await httpClient.get<PaginatedResponse<EventItem>>('/events/search', {
      params: cleanParams,
    });
    return data;
  },

  async getById(id: string): Promise<{ event: EventItem }> {
    const { data } = await httpClient.get<{ event: EventItem }>(`/events/${id}`);
    return data;
  },

  async create(payload: CreateEventPayload): Promise<{ event: EventItem }> {
    const { data } = await httpClient.post<{ event: EventItem }>('/events', payload);
    return data;
  },

  async update(id: string, payload: UpdateEventPayload): Promise<{ event: EventItem }> {
    const { data } = await httpClient.put<{ event: EventItem }>(`/events/${id}`, payload);
    return data;
  },

  async remove(id: string): Promise<void> {
    await httpClient.delete(`/events/${id}`);
  },

  async addSeats(id: string, seats: number): Promise<{ event: EventItem }> {
    const { data } = await httpClient.post<{ event: EventItem }>(`/events/${id}/add-seats`, {
      seats,
    });
    return data;
  },

  async uploadImage(file: File): Promise<{ imageUrl: string }> {
    const { data } = await httpClient.post<{ imageUrl: string }>('/uploads/image', file, {
      headers: {
        'Content-Type': file.type,
      },
    });
    return data;
  },
};
