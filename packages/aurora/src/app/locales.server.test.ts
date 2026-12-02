import { describe, expect, it, vi } from 'vitest';
import { createLocalesBackend } from './locales.server';

const read = (backend: ReturnType<typeof createLocalesBackend>) =>
  new Promise<[unknown, unknown]>((resolve) =>
    backend.read('de', 'common', (error, catalog) => resolve([error, catalog])),
  );

describe('createLocalesBackend', () => {
  it('reads the catalog of a language and a namespace', async () => {
    const load = vi.fn(async () => ({ cmsui: { save: 'Speichern' } }));

    expect(await read(createLocalesBackend(load))).toEqual([
      null,
      { cmsui: { save: 'Speichern' } },
    ]);
    expect(load).toHaveBeenCalledWith('de', 'common');
  });

  it('gives an empty catalog to a language without one', async () => {
    expect(await read(createLocalesBackend(async () => undefined))).toEqual([
      null,
      {},
    ]);
  });

  it('reports a catalog that fails to load', async () => {
    const error = new Error('broken chunk');
    const [received] = await read(
      createLocalesBackend(async () => {
        throw error;
      }),
    );

    expect(received).toBe(error);
  });
});
