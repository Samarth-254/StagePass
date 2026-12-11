import { Knex } from 'knex';
import { TransactionContext } from '../utils/transaction';

/**
 * Knex-backed data access model for the bookings table.
 */
export class BookingModel {
  constructor(private readonly db: Knex) {}

  private query(trx?: TransactionContext) {
    return trx ? trx('bookings') : this.db('bookings');
  }

  async cancelConfirmedByEventId(
    eventId: string,
    now: Date,
    trx?: TransactionContext,
  ): Promise<number> {
    return this.query(trx)
      .where({ event_id: eventId, status: 'confirmed' })
      .update({
        status: 'cancelled',
        cancelled_at: now,
      });
  }
}
