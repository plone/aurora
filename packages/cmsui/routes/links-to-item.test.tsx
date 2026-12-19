import { describe, expect, it, vi } from 'vitest';
import { RouterContextProvider } from 'react-router';
import config from '@plone/registry';
import {
  ploneClientContext,
  ploneContentContext,
} from '@plone/react-router/context';
import { loader } from './links-to-item';

vi.mock('@plone/react-router', () => ({
  requireAuthCookie: vi.fn().mockResolvedValue('fake-token'),
}));

describe('Links to item route', () => {
  describe('loader', () => {
    it('loads the relations whose target is the item', async () => {
      config.settings.apiPath = 'http://example.com';
      const getRelations = vi.fn().mockResolvedValue({
        data: {
          '@id': 'http://example.com/@relations',
          relations: {
            relatedItems: {
              items: [
                {
                  source: {
                    '@id': 'http://example.com/about',
                    title: 'About us',
                  },
                  target: {
                    '@id': 'http://example.com/my-page',
                    title: 'My page',
                  },
                },
              ],
              items_total: 1,
            },
          },
        },
      });
      const context = new RouterContextProvider();
      context.set(ploneClientContext, { getRelations } as any);
      context.set(ploneContentContext, {
        title: 'My page',
        '@components': {
          breadcrumbs: {
            root: 'http://example.com',
            items: [{ '@id': 'http://example.com/my-page', title: 'My page' }],
          },
        },
      } as any);
      const request = new Request('http://example.com/@@links-to-item/my-page');

      const result = await loader({
        request,
        params: { '*': 'my-page' },
        context,
        pattern: '/@@links-to-item/*',
        url: new URL(request.url),
      });

      expect(getRelations).toHaveBeenCalledWith({ target: '/my-page' });
      expect(result.path).toBe('/my-page');
      expect(result.title).toBe('My page');
      expect(result.breadcrumbs?.items?.[0]['@id']).toBe('/my-page');
      expect(result.relations.relatedItems.items[0].source['@id']).toBe(
        '/about',
      );
      expect(result.canManageSite).toBe(false);
    });

    it('tells whether the user can manage the site', async () => {
      config.settings.apiPath = 'http://example.com';
      const context = new RouterContextProvider();
      context.set(ploneClientContext, {
        getRelations: vi.fn().mockResolvedValue({ data: { relations: {} } }),
      } as any);
      context.set(ploneContentContext, {
        title: 'My page',
        '@components': {
          actions: { user: [{ id: 'logout' }, { id: 'plone_setup' }] },
        },
      } as any);
      const request = new Request('http://example.com/@@links-to-item/my-page');

      const result = await loader({
        request,
        params: { '*': 'my-page' },
        context,
        pattern: '/@@links-to-item/*',
        url: new URL(request.url),
      });

      expect(result.canManageSite).toBe(true);
    });
  });
});
