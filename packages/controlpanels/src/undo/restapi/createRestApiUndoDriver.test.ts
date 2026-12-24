import { describe, expect, it, vi } from 'vitest';
import type { RestApiRequest } from '../../content-types/restapi/createRestApiDriver';
import {
  createRestApiUndoDriver,
  type TransactionResponse,
} from './createRestApiUndoDriver';

// As a Plone 6.2 site sends them, newest first.
const TRANSACTIONS: TransactionResponse[] = [
  {
    id: 'QkExbzE4Y2puQ0k9\n 2026-12-01T15:51:46 /Plone/PATCH_application_json_@transactions Undo /Plone/news/PATCH_application_json_',
    description:
      '/Plone/PATCH_application_json_@transactions\nUndo /Plone/news/PATCH_application_json_',
    username: '/Plone/acl_users editor',
    time: '2026-12-01T15:51:46',
    size: 11857,
  },
  {
    id: 'QkExbjVxMkhkY1k9\n 2026-12-01T12:10:03 /Plone/POST_application_json_@login',
    description: '/Plone/POST_application_json_@login',
    username: ' admin',
    time: '2026-12-01T12:10:03',
    size: 812,
  },
  {
    id: 'QkFkUmlCaUlwbmM9\n 2026-03-03T10:48:05 initial database creation',
    description: 'initial database creation',
    username: '',
    time: '2026-03-03T10:48:05',
    size: 154,
  },
];

function fakeRequest(answer: (method: string, path: string) => unknown) {
  return vi.fn(async (method: string, path: string) =>
    answer(method, path),
  ) as unknown as RestApiRequest & ReturnType<typeof vi.fn>;
}

describe('createRestApiUndoDriver', () => {
  it('lists the transactions, with their path, note and user', async () => {
    const driver = createRestApiUndoDriver(fakeRequest(() => TRANSACTIONS));
    expect(await driver.listTransactions()).toEqual([
      {
        id: TRANSACTIONS[0].id,
        path: '/Plone/PATCH_application_json_@transactions',
        note: 'Undo /Plone/news/PATCH_application_json_',
        user: 'editor',
        time: '2026-12-01T15:51:46',
        isUndo: true,
      },
      {
        id: TRANSACTIONS[1].id,
        path: '/Plone/POST_application_json_@login',
        note: '',
        user: 'admin',
        time: '2026-12-01T12:10:03',
        isUndo: false,
      },
      {
        id: TRANSACTIONS[2].id,
        path: '',
        note: 'initial database creation',
        user: null,
        time: '2026-03-03T10:48:05',
        isUndo: false,
      },
    ]);
  });

  it('undoes the transactions with their ids', async () => {
    const request = fakeRequest(() => ({
      message: 'Transactions have been reverted successfully.',
    }));
    await createRestApiUndoDriver(request).undoTransactions([
      TRANSACTIONS[1].id,
    ]);
    expect(request).toHaveBeenCalledWith('patch', '/@transactions', {
      data: { transaction_ids: [TRANSACTIONS[1].id] },
    });
  });

  it("fails with plone.restapi's message, unwrapped", async () => {
    const driver = createRestApiUndoDriver(
      fakeRequest(() => {
        throw {
          status: 400,
          data: {
            type: 'BadRequest',
            message: "{'errors': 'Failed in undoing transactions'}",
          },
        };
      }),
    );
    await expect(driver.undoTransactions(['x'])).rejects.toMatchObject({
      message: 'Failed in undoing transactions',
      status: 400,
    });
  });
});
