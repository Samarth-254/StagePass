import { seedDemoEvents } from '../../src/seeds/seedDemo';
import { FakeClock } from '../helpers/FakeClock';
import { FakeEventModel } from '../helpers/FakeEventModel';
import { FakeUserModel } from '../helpers/FakeUserModel';

describe('seedDemoEvents with count option', () => {
  it('seeds up to requested count (e.g. 300) and is idempotent by eventCode', async () => {
    const eventModel = new FakeEventModel();
    const userModel = new FakeUserModel();
    const clock = new FakeClock(new Date('2026-12-12T10:00:00.000Z'));

    const first = await seedDemoEvents(
      eventModel,
      userModel,
      clock,
      { email: 'demo@example.com', password: 'demo-password-123', bcryptSaltRounds: 4 },
      { count: 300 },
    );

    expect(first.eventsCreated).toBe(300);
    expect(eventModel.events).toHaveLength(300);

    const second = await seedDemoEvents(
      eventModel,
      userModel,
      clock,
      { email: 'demo@example.com', password: 'demo-password-123', bcryptSaltRounds: 4 },
      { count: 300 },
    );

    expect(second.eventsCreated).toBe(0);
    expect(eventModel.events).toHaveLength(300);
  });
});
