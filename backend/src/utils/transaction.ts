import { Knex } from 'knex';

/**
 * Opaque transaction context passed from TransactionManager into repository methods.
 */
export type TransactionContext = Knex.Transaction;

/**
 * Abstraction over database transactions so services can own transaction boundaries
 * without importing Knex directly.
 */
export interface TransactionManager {
  run<T>(fn: (trx: TransactionContext) => Promise<T>): Promise<T>;
}

/**
 * Knex-backed TransactionManager implementation.
 */
export class KnexTransactionManager implements TransactionManager {
  constructor(private readonly db: Knex) {}

  async run<T>(fn: (trx: TransactionContext) => Promise<T>): Promise<T> {
    return this.db.transaction(async (trx) => fn(trx));
  }
}
