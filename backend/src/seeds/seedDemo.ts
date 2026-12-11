import bcrypt from 'bcryptjs';
import { EventCategory, EventRepository } from '../models/event.model';
import { UserRepository } from '../models/user.model';
import { Clock } from '../utils/clock';
import { toCents } from '../utils/money';

export interface DemoUserSeedInput {
  email: string;
  password: string;
  bcryptSaltRounds: number;
}

export interface SeedDemoResult {
  eventsCreated: number;
  demoUserCreated: boolean;
}

interface DemoEventTemplate {
  eventCode: string;
  name: string;
  venue: string;
  category: EventCategory;
  daysFromNow: number;
  hourUtc: number;
  ticketPriceInr: number;
  totalSeats: number;
  seatsAvailable: number;
}

const DEMO_EVENTS: DemoEventTemplate[] = [
  {
    eventCode: 'CON-MUM-01',
    name: 'Indie Monsoon Live',
    venue: 'NSCI Dome, Mumbai',
    category: 'concert',
    daysFromNow: 5,
    hourUtc: 14,
    ticketPriceInr: 1499,
    totalSeats: 200,
    seatsAvailable: 3,
  },
  {
    eventCode: 'CON-BLR-02',
    name: 'Synthwave Night Bengaluru',
    venue: 'Jayamahal Palace, Bengaluru',
    category: 'concert',
    daysFromNow: 12,
    hourUtc: 15,
    ticketPriceInr: 999,
    totalSeats: 150,
    seatsAvailable: 0,
  },
  {
    eventCode: 'CON-GOA-03',
    name: 'Sunset Acoustic Sessions',
    venue: 'Vagator Hilltop, Goa',
    category: 'concert',
    daysFromNow: 28,
    hourUtc: 12,
    ticketPriceInr: 799,
    totalSeats: 300,
    seatsAvailable: 300,
  },
  {
    eventCode: 'CONF-BLR-01',
    name: 'India Cloud & AI Summit',
    venue: 'BIEC Convention Centre, Bengaluru',
    category: 'conference',
    daysFromNow: 18,
    hourUtc: 4,
    ticketPriceInr: 2499,
    totalSeats: 500,
    seatsAvailable: 420,
  },
  {
    eventCode: 'CONF-HYD-02',
    name: 'Open Source Builders Meetup',
    venue: 'HICC Novotel, Hyderabad',
    category: 'conference',
    daysFromNow: 9,
    hourUtc: 5,
    ticketPriceInr: 0,
    totalSeats: 120,
    seatsAvailable: 45,
  },
  {
    eventCode: 'CONF-PUN-03',
    name: 'Design Systems India',
    venue: 'JW Marriott, Pune',
    category: 'conference',
    daysFromNow: 45,
    hourUtc: 4,
    ticketPriceInr: 1999,
    totalSeats: 180,
    seatsAvailable: 180,
  },
  {
    eventCode: 'SPT-DEL-01',
    name: 'Capital T20 Floodlight Clash',
    venue: 'Arun Jaitley Stadium, New Delhi',
    category: 'sports',
    daysFromNow: 15,
    hourUtc: 14,
    ticketPriceInr: 1250,
    totalSeats: 400,
    seatsAvailable: 88,
  },
  {
    eventCode: 'SPT-CHE-02',
    name: 'Marina Marathon 10K',
    venue: 'Marina Beach Promenade, Chennai',
    category: 'sports',
    daysFromNow: 34,
    hourUtc: 1,
    ticketPriceInr: 499,
    totalSeats: 600,
    seatsAvailable: 540,
  },
  {
    eventCode: 'SPT-AHM-03',
    name: 'Pro Kabaddi Invitational',
    venue: 'EKA Arena, Ahmedabad',
    category: 'sports',
    daysFromNow: 60,
    hourUtc: 13,
    ticketPriceInr: 650,
    totalSeats: 250,
    seatsAvailable: 250,
  },
  {
    eventCode: 'THR-MUM-01',
    name: 'The Midnight Stage Play',
    venue: 'Prithvi Theatre, Mumbai',
    category: 'theatre',
    daysFromNow: 7,
    hourUtc: 13,
    ticketPriceInr: 550,
    totalSeats: 80,
    seatsAvailable: 18,
  },
  {
    eventCode: 'THR-KOL-02',
    name: 'Tagore Classics Reimagined',
    venue: 'Nandan Auditorium, Kolkata',
    category: 'theatre',
    daysFromNow: 22,
    hourUtc: 12,
    ticketPriceInr: 350,
    totalSeats: 140,
    seatsAvailable: 112,
  },
  {
    eventCode: 'THR-JAI-03',
    name: 'Rajasthani Folk & Puppetry Gala',
    venue: 'Jawahar Kala Kendra, Jaipur',
    category: 'theatre',
    daysFromNow: 75,
    hourUtc: 13,
    ticketPriceInr: 450,
    totalSeats: 160,
    seatsAvailable: 160,
  },
];

function addDaysUtc(base: Date, days: number, hourUtc: number): Date {
  const date = new Date(base.getTime() + days * 24 * 60 * 60 * 1000);
  date.setUTCHours(hourUtc, 0, 0, 0);
  return date;
}

/**
 * Idempotently seeds realistic demo events (relative to the injected Clock) and a demo user.
 */
export async function seedDemoEvents(
  eventModel: EventRepository,
  userModel: UserRepository,
  clock: Clock,
  demoUser: DemoUserSeedInput,
): Promise<SeedDemoResult> {
  const now = clock.now();
  let eventsCreated = 0;

  for (const item of DEMO_EVENTS) {
    const existing = await eventModel.findByCode(item.eventCode);
    if (existing) {
      continue;
    }

    const created = await eventModel.create({
      eventCode: item.eventCode,
      name: item.name,
      venue: item.venue,
      category: item.category,
      dateTime: addDaysUtc(now, item.daysFromNow, item.hourUtc),
      ticketPriceCents: toCents(item.ticketPriceInr),
      totalSeats: item.totalSeats,
      now,
    });

    const bookedSeats = item.totalSeats - item.seatsAvailable;
    if (bookedSeats > 0) {
      await eventModel.decrementSeatsIfAvailable(created.id, bookedSeats, now);
    }

    eventsCreated++;
  }

  const normalizedEmail = demoUser.email.trim().toLowerCase();
  const existingUser = await userModel.findByEmail(normalizedEmail);
  let demoUserCreated = false;

  if (!existingUser) {
    const passwordHash = await bcrypt.hash(demoUser.password, demoUser.bcryptSaltRounds);
    await userModel.create({
      name: 'Demo User',
      email: normalizedEmail,
      passwordHash,
      role: 'user',
    });
    demoUserCreated = true;
  }

  return { eventsCreated, demoUserCreated };
}
