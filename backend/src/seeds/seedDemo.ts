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
  imageUrl: string;
  description: string;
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
    imageUrl: 'https://images.unsplash.com/photo-1470229722913-7c0e2dbbafd3?auto=format&fit=crop&w=1200&q=80',
    description:
      'An electrifying evening of India’s top indie-rock and acoustic bands performing under the NSCI Dome. Doors open 90 minutes prior with curated food stalls and vinyl pop-ups.',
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
    imageUrl: 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?auto=format&fit=crop&w=1200&q=80',
    description:
      'Retro-futuristic electronic sets, laser light architecture, and analog synths on the open-air palace lawns. Featuring four live electronic acts back-to-back.',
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
    imageUrl: 'https://images.unsplash.com/photo-1459749411175-04bf5292ceea?auto=format&fit=crop&w=1200&q=80',
    description:
      'Golden-hour acoustic performances overlooking the Arabian Sea. Bring your friends for stripped-down sets, artisanal beverages, and coastal breeze.',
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
    imageUrl: 'https://images.unsplash.com/photo-1540575467063-178a50c2df87?auto=format&fit=crop&w=1200&q=80',
    description:
      'Full-day engineering conference covering distributed systems, production LLM infrastructure, and cloud-native security. Includes lunch, workshops, and networking mixer.',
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
    imageUrl: 'https://images.unsplash.com/photo-1505373877841-8d25f7d46678?auto=format&fit=crop&w=1200&q=80',
    description:
      'Community-driven lightning talks, live code clinics, and maintainer panels for open-source contributors. Free entry with prior seat reservation.',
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
    imageUrl: 'https://images.unsplash.com/photo-1515187029135-18ee286d815b?auto=format&fit=crop&w=1200&q=80',
    description:
      'Hands-on tracks on multi-brand design tokens, accessibility engineering, and Figma-to-code workflows led by principal product designers.',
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
    imageUrl: 'https://images.unsplash.com/photo-1531415074968-036ba1b575da?auto=format&fit=crop&w=1200&q=80',
    description:
      'High-stakes evening T20 showdown under the stadium floodlights. Gates open 2 hours before the first ball; valid photo ID required at entry.',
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
    imageUrl: 'https://images.unsplash.com/photo-1552674605-db6ffd4facb5?auto=format&fit=crop&w=1200&q=80',
    description:
      'Sunrise coastal 10K run along Marina Beach with RFID timing chips, hydration stations every 2 km, finisher medal, and post-run breakfast.',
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
    imageUrl: 'https://images.unsplash.com/photo-1461896836934-ffe607ba8211?auto=format&fit=crop&w=1200&q=80',
    description:
      'Double-header indoor kabaddi action featuring top raiders and defenders in a climate-controlled arena with courtside fan zones.',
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
    imageUrl: 'https://images.unsplash.com/photo-1503095396549-807759245b35?auto=format&fit=crop&w=1200&q=80',
    description:
      'An intimate, critically acclaimed two-act drama set in a late-night Mumbai café. No late seating once the curtain rises.',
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
    imageUrl: 'https://images.unsplash.com/photo-1507676184212-d03ab07a01bf?auto=format&fit=crop&w=1200&q=80',
    description:
      'Contemporary theatrical adaptation of timeless literary works with live classical accompaniment and expressive stage lighting.',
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
    imageUrl: 'https://images.unsplash.com/photo-1518834107812-67b0b7c58434?auto=format&fit=crop&w=1200&q=80',
    description:
      'Traditional Kathputli storytelling, Manganiyar folk ensembles, and courtyard stage performances celebrating Rajasthani heritage.',
  },
];

function addDaysUtc(base: Date, days: number, hourUtc: number): Date {
  const date = new Date(base.getTime() + days * 24 * 60 * 60 * 1000);
  date.setUTCHours(hourUtc, 0, 0, 0);
  return date;
}

export interface SeedDemoOptions {
  count?: number;
}

const EXTRA_CITIES = ['Mumbai', 'Bengaluru', 'New Delhi', 'Hyderabad', 'Pune', 'Chennai', 'Goa'];
const EXTRA_CATEGORIES: EventCategory[] = ['concert', 'conference', 'sports', 'theatre'];

function buildSeedTemplates(count?: number): DemoEventTemplate[] {
  const target = count ?? DEMO_EVENTS.length;
  if (target <= DEMO_EVENTS.length) {
    return DEMO_EVENTS.slice(0, target);
  }
  const templates = [...DEMO_EVENTS];
  for (let i = DEMO_EVENTS.length; i < target; i++) {
    const base = DEMO_EVENTS[i % DEMO_EVENTS.length];
    const city = EXTRA_CITIES[i % EXTRA_CITIES.length];
    const category = EXTRA_CATEGORIES[i % EXTRA_CATEGORIES.length];
    const num = String(i + 1).padStart(3, '0');
    templates.push({
      eventCode: `BULK-${num}`,
      name: `${base.name} #${num}`,
      venue: `${city} Arena`,
      category,
      daysFromNow: 5 + (i % 120),
      hourUtc: 6 + (i % 12),
      ticketPriceInr: (i % 6) * 250,
      totalSeats: 200,
      seatsAvailable: 150 + (i % 50),
      imageUrl: base.imageUrl,
      description: base.description,
    });
  }
  return templates;
}

/**
 * Idempotently seeds realistic demo events (relative to the injected Clock) and a demo user.
 */
export async function seedDemoEvents(
  eventModel: EventRepository,
  userModel: UserRepository,
  clock: Clock,
  demoUser: DemoUserSeedInput,
  options?: SeedDemoOptions,
): Promise<SeedDemoResult> {
  const now = clock.now();
  let eventsCreated = 0;
  const templates = buildSeedTemplates(options?.count);

  for (const item of templates) {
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
      imageUrl: item.imageUrl,
      description: item.description,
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
