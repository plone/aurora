import type { UndoDriver } from '../driver';
import type { Transaction } from '../types';
import {
  mockTransactions,
  toServerTime,
  transactionId,
  UNDO_PATH,
} from './fixtures';

export interface MockUndoDriverOptions {
  /** Replaces the default transactions, newest first. */
  transactions?: Transaction[];
  /** Who undoes, in the transactions the undos add. */
  user?: string;
  /** Milliseconds every call waits before answering. */
  latency?: number;
}

const clone = <T>(value: T): T => structuredClone(value);

/**
 * A driver that keeps its transactions in memory, and undoes them like the
 * ZODB does: an undo adds a newest transaction, the undone one stays in the
 * list, and undoing it again fails. For stories, tests and backends without
 * undo, such as the DemoStorage of the acceptance tests.
 */
export function createMockUndoDriver(
  options: MockUndoDriverOptions = {},
): UndoDriver {
  const transactions = clone(options.transactions ?? mockTransactions);
  const undone = new Set<string>();
  let count = 0;

  const wait = <T>(value: T): Promise<T> =>
    new Promise((resolve) =>
      setTimeout(() => resolve(clone(value)), options.latency ?? 0),
    );
  const fail = (message: string): Promise<never> =>
    new Promise((_, reject) =>
      setTimeout(() => reject(new Error(message)), options.latency ?? 0),
    );

  return {
    listTransactions: () => wait(transactions),

    undoTransactions: (ids) => {
      if (ids.length === 0) return wait(undefined);
      const found = ids.map((id) => transactions.find((t) => t.id === id));
      // The ZODB fails when a later transaction changed the same objects,
      // as the undo of an undone transaction did.
      if (
        found.some((transaction) => !transaction || undone.has(transaction.id))
      ) {
        return fail('Failed in undoing transactions');
      }
      ids.forEach((id) => undone.add(id));
      // plone.restapi notes the last word of each id, the end of its
      // description.
      const note = `Undo ${ids.map((id) => id.split(/\s+/).pop()).join(' ')}`;
      const time = toServerTime(new Date());
      transactions.unshift({
        id: transactionId(`undo-${++count}`, time, `${UNDO_PATH} ${note}`),
        path: UNDO_PATH,
        note,
        user: options.user ?? 'admin',
        time,
        isUndo: true,
      });
      return wait(undefined);
    },
  };
}
