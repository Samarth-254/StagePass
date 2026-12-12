import { Knex } from 'knex';
import { TransactionContext } from '../utils/transaction';

export interface IdempotencyRecord {
  id: string;
  userId: string;
  key: string;
  requestHash: string;
  bookingId: string | null;
  createdAt: Date;
}

export interface IdempotencyRepository {
  insertOrGetExisting(
    userId: string,
    key: string,
    requestHash: string,
    trx?: TransactionContext,
  ): Promise<{ inserted: boolean; record: IdempotencyRecord }>;
  attachBookingId(id: string, bookingId: string, trx?: TransactionContext): Promise<void>;
}

interface IdempotencyRow {
  id: string;
  user_id: string;
  key: string;
  request_hash: string;
  booking_id: string | null;
  created_at: Date;
}

function mapRow(row: IdempotencyRow): IdempotencyRecord {
  return {
    id: row.id,
    userId: row.user_id,
    key: row.key,
    requestHash: row.request_hash,
    bookingId: row.booking_id ?? null,
    createdAt: new Date(row.created_at),
  };
}

/**
 * Knex-backed repository for booking Idempotency-Key records.
 */
export class IdempotencyModel implements IdempotencyRepository {
  constructor(private readonly db: Knex) {}

  private query(trx?: TransactionContext) {
    return trx ? trx<IdempotencyRow>('idempotency_keys') : this.db<IdempotencyRow>('idempotency_keys');
  }

  async insertOrGetExisting(
    userId: string,
    key: string,
    requestHash: string,
    trx?: TransactionContext,
  ): Promise<{ inserted: boolean; record: IdempotencyRecord }> {
    const conn = trx ?? this.db;
    const insertedResult = await conn.raw<{ rows: IdempotencyRow[] }>(
      `INSERT INTO idempotency_keys (user_id, key, request_hash)
       VALUES (?, ?, ?)
       ON CONFLICT (user_id, key) DO NOTHING
       RETURNING *`,
      [userId, key, requestHash],
    );

    if (insertedResult.rows.length > 0) {
      return { inserted: true, record: mapRow(insertedResult.rows[0]) };
    }

    const existing = await this.query(trx).where({ user_id: userId, key }).first();
    if (!existing) {
      throw new Error('Idempotency key conflict occurred but existing record was not found');
    }
    return { inserted: false, record: mapRow(existing) };
  }

  async attachBookingId(id: string, bookingId: string, trx?: TransactionContext): Promise<void> {
    await this.query(trx).where({ id }).update({ booking_id: bookingId });
  }
}
