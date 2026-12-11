import { Clock } from '../../src/utils/clock';

/**
 * Deterministic test double for Clock supporting explicit time setting and advancement.
 */
export class FakeClock implements Clock {
  private currentTimeMs: number;

  constructor(initialDate: Date = new Date('2026-01-01T00:00:00.000Z')) {
    this.currentTimeMs = initialDate.getTime();
  }

  now(): Date {
    return new Date(this.currentTimeMs);
  }

  setNow(date: Date): void {
    this.currentTimeMs = date.getTime();
  }

  advanceBy(ms: number): void {
    this.currentTimeMs += ms;
  }
}
