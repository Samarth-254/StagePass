import { TransactionContext } from '../../src/utils/transaction';

/**
 * Minimal in-memory booking tracker for Slice 3 EventService unit tests;
 * expanded in Slice 4.
 */
export class FakeBookingModelForEvents {
  public cancelledEventIds: string[] = [];

  async cancelConfirmedByEventId(
    eventId: string,
    _now: Date,
    _trx?: TransactionContext,
  ): Promise<number> {
    this.cancelledEventIds.push(eventId);
    return 1;
  }
}
