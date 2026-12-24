import type { Transaction, UndoDriver } from '@plone/controlpanels';
import { jsonRequest, resourceRequest } from '../../helpers/resourceRequest';

/** Where the driver's resource route lives (see `routes/api/transactions.tsx`). */
const API = '/@transactions';

/**
 * The Undo control panel's driver in Aurora. It calls Aurora's
 * `@transactions` resource route, which runs `@plone/controlpanels`'
 * plone.restapi driver on the server, with the user's credentials.
 */
export function createAuroraUndoDriver(): UndoDriver {
  return {
    listTransactions: () => resourceRequest<Transaction[]>(API),

    undoTransactions: async (ids) => {
      await resourceRequest(API, jsonRequest('PATCH', { ids }));
    },
  };
}
