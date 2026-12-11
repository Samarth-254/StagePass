/**
 * Time-provider abstraction so domain services can evaluate time-dependent rules deterministically in tests.
 */
export interface Clock {
  now(): Date;
}

/**
 * Production Clock implementation backed by the system wall clock.
 */
export class SystemClock implements Clock {
  now(): Date {
    return new Date();
  }
}
