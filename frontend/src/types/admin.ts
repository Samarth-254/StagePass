import { BookingStatus } from './booking';
import { EventCategory } from './event';

export interface CategoryAnalyticsItem {
  category: EventCategory;
  eventsCount: number;
  ticketsSold: number;
  revenue: number;
}

export interface TopEventAnalyticsItem {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  category: EventCategory;
  dateTime: string;
  ticketPrice: number;
  totalSeats: number;
  seatsAvailable: number;
  ticketsSold: number;
  revenue: number;
}

export interface DailyBookingAnalyticsItem {
  date: string;
  bookingsCount: number;
  ticketsSold: number;
  revenue: number;
}

export interface AdminAnalytics {
  totalEvents: number;
  upcomingEvents: number;
  totalRevenue: number;
  totalTicketsSold: number;
  confirmedBookingsCount: number;
  cancelledBookingsCount: number;
  totalSeats: number;
  seatsAvailable: number;
  occupancyRate: number;
  revenueByCategory: CategoryAnalyticsItem[];
  topEvents: TopEventAnalyticsItem[];
  dailyBookings: DailyBookingAnalyticsItem[];
}

export interface AdminBookingItem {
  id: string;
  eventId: string;
  userId: string;
  tickets: number;
  totalPrice: number;
  status: BookingStatus;
  bookedAt: string;
  cancelledAt: string | null;
  checkedInAt?: string | null;
  attendeeName: string;
  attendeeEmail: string;
  attendeePhone: string | null;
  accountUser: {
    id: string;
    name: string;
    email: string;
  };
  event: {
    id: string;
    eventCode: string;
    name: string;
    venue: string;
    category: EventCategory;
    dateTime: string;
  };
}

export interface CheckInBookingResult {
  id: string;
  passCode: string;
  attendeeName: string;
  attendeeEmail: string;
  attendeePhone: string | null;
  tickets: number;
  status: BookingStatus;
  checkedInAt: string | null;
  event: {
    id: string;
    eventCode: string;
    name: string;
    venue: string;
    category: EventCategory;
    dateTime: string;
  };
}
