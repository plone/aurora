import { describe, expect, it } from 'vitest';
import { settleItems } from './batch';

describe('settleItems', () => {
  it('reports each item, with the same shape for all errors', async () => {
    const failures: Record<string, unknown> = {
      b: { status: 400, data: { type: 'BadRequest', message: 'Wrong' } },
      // plone.restapi's answer for a locked item.
      c: {
        status: 403,
        data: { error: { type: 'Forbidden', message: 'Resource is locked.' } },
      },
    };
    const result = await settleItems(
      [{ id: 'a' }, { id: 'b' }, { id: 'c' }],
      ({ id }) =>
        failures[id] ? Promise.reject(failures[id]) : Promise.resolve(),
      'Error',
    );

    expect(result.ok).toEqual([{ id: 'a' }]);
    expect(result.errors).toEqual([
      { id: 'b', __error: failures.b },
      {
        id: 'c',
        __error: {
          status: 403,
          data: { type: 'Forbidden', message: 'Resource is locked.' },
        },
      },
    ]);
  });
});
