import { randomUUID } from 'crypto';
import {
  IdempotencyRecord,
  IdempotencyRepository,
} from '../../src/models/idempotency.model';
import { TransactionContext } from '../../src/utils/transaction';

export class FakeIdempotencyModel implements IdempotencyRepository {
  public records: IdempotencyRecord[] = [];

  async insertOrGetExisting(
    userId: string,
    key: string,
    requestHash: string,
    _trx?: TransactionContext,
  ): Promise<{ inserted: boolean; record: IdempotencyRecord }> {
    const existing = this.records.find((r) => r.userId === userId && r.key === key);
    if (existing) {
      return { inserted: false, record: existing };
    }

    const record: IdempotencyRecord = {
      id: randomUUID(),
      userId,
      key,
      requestHash,
      bookingId: null,
      createdAt: new Date(),
    };
    this.records.push(record);
    return { inserted: true, record };
  }

  async attachBookingId(id: string, bookingId: string, _trx?: TransactionContext): Promise<void> {
    const rec = this.records.find((r) => r.id === id);
    if (rec) rec.bookingId = bookingId;
  }
}
