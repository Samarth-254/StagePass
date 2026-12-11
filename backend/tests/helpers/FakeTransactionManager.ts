import { TransactionContext, TransactionManager } from '../../src/utils/transaction';

/**
 * In-memory no-op TransactionManager for unit tests.
 */
export class FakeTransactionManager implements TransactionManager {
  async run<T>(fn: (trx: TransactionContext) => Promise<T>): Promise<T> {
    return fn({} as TransactionContext);
  }
}
