import type { RestApiRequest } from '../../content-types/restapi/createRestApiDriver';
import { errorMessage } from '../../content-types/restapi/dexterityTypes';
import type { UndoDriver } from '../driver';
import type { Transaction } from '../types';

/** An item of plone.restapi's `GET @transactions`. */
export interface TransactionResponse {
  /** The transaction id in base64, then its time and description. */
  id: string;
  /**
   * The path of the request that made it, when there was one, then its
   * note: `/Plone/PATCH_application_json_@transactions\nUndo /Plone/news`.
   */
  description: string;
  /** `<user folder path> <user id>`, empty for Zope's own transactions. */
  username: string;
  /** The server's local time, without an offset. */
  time: string;
  size: number;
}

/** Turns an item of `GET @transactions` into the control panel's model. */
export function toTransaction(response: TransactionResponse): Transaction {
  const [first = '', ...rest] = response.description.trim().split(/\s+/);
  const path = first.startsWith('/') ? first : '';
  const note = (path ? rest : [first, ...rest]).join(' ');
  return {
    id: response.id,
    note,
    path,
    user: response.username.trim().split(/\s+/).pop() || null,
    time: response.time,
    isUndo: /^Undo\b/.test(note),
  };
}

// plone.restapi fails an undo with a `BadRequest` that holds a dict, so its
// message is the dict's repr: `{'errors': 'Failed in undoing transactions'}`.
const unwrap = (message: string) =>
  /^\{'errors': '(.*)'\}$/.exec(message)?.[1] ?? message;

/**
 * The Undo control panel's driver for plone.restapi, on `@transactions`.
 * `send` is the app's way to call plone.restapi, with its credentials.
 */
export function createRestApiUndoDriver(send: RestApiRequest): UndoDriver {
  // Fails with plone.restapi's message, and the status.
  const request: RestApiRequest = <T>(
    method: Parameters<RestApiRequest>[0],
    path: string,
    options?: Parameters<RestApiRequest>[2],
  ) =>
    send<T>(method, path, options).catch((error: unknown) => {
      const status =
        Number((error as { status?: number })?.status) || undefined;
      throw Object.assign(
        new Error(
          unwrap(errorMessage(error, `${status ?? ''} ${method} ${path}`)),
        ),
        { status },
      );
    });

  return {
    listTransactions: async () =>
      (await request<TransactionResponse[]>('get', '/@transactions')).map(
        toTransaction,
      ),

    undoTransactions: async (ids) => {
      await request('patch', '/@transactions', {
        data: { transaction_ids: ids },
      });
    },
  };
}
