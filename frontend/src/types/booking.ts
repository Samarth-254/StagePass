export type BookingStatus = 'confirmed' | 'cancelled';

export interface BookingEventSummary {
  id: string;
  name: string;
  eventCode: string;
  venue: string;
  dateTime: string;
  imageUrl?: string | null;
  description?: string | null;
}

export interface BookingItem {
  id: string;
  eventId: string;
  userId: string;
  tickets: number;
  totalPrice: number;
  status: BookingStatus;
  bookedAt: string;
  cancelledAt?: string | null;
  canCancel?: boolean;
  event?: BookingEventSummary;
}

export interface BookingResponse {
  booking: BookingItem;
}
