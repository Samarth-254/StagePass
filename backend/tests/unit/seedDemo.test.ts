import { seedDemoEvents } from '../../src/seeds/seedDemo';
import { FakeClock } from '../helpers/FakeClock';
import { FakeEventModel } from '../helpers/FakeEventModel';
import { FakeUserModel } from '../helpers/FakeUserModel';

describe('seedDemoEvents', () => {
  const now = new Date('2026-06-01T12:00:00.000Z');
  const demoUser = {
    email: 'demo@example.com',
    password: 'demo-password-123',
    bcryptSaltRounds: 4,
  };

  it('seeds 12 realistic upcoming events across all 4 categories, including free, low-seat (3), and sold-out (0)', async () => {
    const eventModel = new FakeEventModel();
    const userModel = new FakeUserModel();
    const clock = new FakeClock(now);

    const result = await seedDemoEvents(eventModel, userModel, clock, demoUser);

    expect(result.eventsCreated).toBe(12);
    expect(result.demoUserCreated).toBe(true);
    expect(eventModel.events).toHaveLength(12);

    const categories = new Set(eventModel.events.map((e) => e.category));
    expect(categories).toEqual(new Set(['concert', 'conference', 'sports', 'theatre']));

    expect(eventModel.events.every((e) => e.dateTime.getTime() > now.getTime())).toBe(true);
    expect(eventModel.events.some((e) => e.ticketPriceCents === 0)).toBe(true);
    expect(eventModel.events.some((e) => e.seatsAvailable === 3)).toBe(true);
    expect(eventModel.events.some((e) => e.seatsAvailable === 0)).toBe(true);

    const storedUser = await userModel.findByEmail('demo@example.com');
    expect(storedUser).not.toBeNull();
    expect(storedUser!.role).toBe('user');
  });

  it('is idempotent when run twice', async () => {
    const eventModel = new FakeEventModel();
    const userModel = new FakeUserModel();
    const clock = new FakeClock(now);

    const first = await seedDemoEvents(eventModel, userModel, clock, demoUser);
    const second = await seedDemoEvents(eventModel, userModel, clock, demoUser);

    expect(first.eventsCreated).toBe(12);
    expect(second.eventsCreated).toBe(0);
    expect(second.demoUserCreated).toBe(false);
    expect(eventModel.events).toHaveLength(12);
  });
});
