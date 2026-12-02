import { describe, expect, it } from 'vitest';
import { createMockUndoDriver } from './createMockUndoDriver';
import { mockTransactions } from './fixtures';

describe('createMockUndoDriver', () => {
  it('lists the transactions, newest first, with Zope’s own last', async () => {
    const transactions = await createMockUndoDriver().listTransactions();
    expect(transactions).toHaveLength(45);
    expect(transactions[0].time > transactions[1].time).toBe(true);
    expect(transactions.at(-1)).toMatchObject({
      note: 'initial database creation',
      user: null,
    });
  });

  it('adds an undo as the newest transaction, and keeps the undone one', async () => {
    const driver = createMockUndoDriver({ user: 'editor' });
    const [, target] = mockTransactions;
    await driver.undoTransactions([target.id]);
    const transactions = await driver.listTransactions();
    expect(transactions).toHaveLength(46);
    expect(transactions[0]).toMatchObject({
      note: `Undo ${target.path}`,
      user: 'editor',
      isUndo: true,
    });
    expect(transactions.map((t) => t.id)).toContain(target.id);
  });

  it('fails to undo a transaction again, or one it does not know', async () => {
    const driver = createMockUndoDriver();
    const [, target] = mockTransactions;
    await driver.undoTransactions([target.id]);
    await expect(driver.undoTransactions([target.id])).rejects.toThrow(
      'Failed in undoing transactions',
    );
    await expect(driver.undoTransactions(['unknown'])).rejects.toThrow();
    expect(await driver.listTransactions()).toHaveLength(46);
  });

  it('keeps its data to itself', async () => {
    const driver = createMockUndoDriver();
    const [first] = await driver.listTransactions();
    first.note = 'changed';
    expect((await driver.listTransactions())[0].note).not.toBe('changed');
  });
});
