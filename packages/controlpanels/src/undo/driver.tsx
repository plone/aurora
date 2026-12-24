import { createContext, useContext } from 'react';
import type { ReactNode } from 'react';
import type { Transaction } from './types';

/**
 * How the Undo control panel reads and undoes transactions.
 *
 * The screen never calls a backend itself: every app passes a driver that
 * reads and writes through its own access to the backend, and tests and
 * stories use the mock driver. For plone.restapi, `createRestApiUndoDriver`
 * is that driver: Aurora runs it on the server, Volto in the browser.
 */
export interface UndoDriver {
  /** The transactions that can be undone, newest first. */
  listTransactions(): Promise<Transaction[]>;
  /**
   * Undoes the transactions together, in a new transaction: when one of them
   * can't be undone, none is.
   */
  undoTransactions(ids: string[]): Promise<void>;
}

const UndoDriverContext = createContext<UndoDriver | null>(null);

export function UndoDriverProvider({
  driver,
  children,
}: {
  driver: UndoDriver;
  children?: ReactNode;
}) {
  return (
    <UndoDriverContext.Provider value={driver}>
      {children}
    </UndoDriverContext.Provider>
  );
}

/** The driver of the closest `UndoDriverProvider`. */
export function useUndoDriver(): UndoDriver {
  const driver = useContext(UndoDriverContext);
  if (!driver) {
    throw new Error('useUndoDriver must be used inside an UndoDriverProvider');
  }
  return driver;
}
