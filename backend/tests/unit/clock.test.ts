import { SystemClock } from '../../src/utils/clock';
import { FakeClock } from '../helpers/FakeClock';

describe('SystemClock', () => {
  it('returns the current Date', () => {
    const clock = new SystemClock();
    const before = Date.now();
    const now = clock.now();
    const after = Date.now();

    expect(now).toBeInstanceOf(Date);
    expect(now.getTime()).toBeGreaterThanOrEqual(before);
    expect(now.getTime()).toBeLessThanOrEqual(after);
  });
});

describe('FakeClock', () => {
  it('returns the configured initial date', () => {
    const initial = new Date('2026-06-01T12:00:00.000Z');
    const clock = new FakeClock(initial);

    expect(clock.now()).toEqual(initial);
    expect(clock.now()).not.toBe(initial);
  });

  it('can be set to a new date', () => {
    const clock = new FakeClock(new Date('2026-06-01T12:00:00.000Z'));
    const nextDate = new Date('2026-07-15T09:30:00.000Z');

    clock.setNow(nextDate);

    expect(clock.now()).toEqual(nextDate);
  });

  it('can advance time by milliseconds', () => {
    const clock = new FakeClock(new Date('2026-06-01T12:00:00.000Z'));

    clock.advanceBy(60_000);

    expect(clock.now()).toEqual(new Date('2026-06-01T12:01:00.000Z'));
  });
});
