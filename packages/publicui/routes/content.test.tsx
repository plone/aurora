import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import config from '@plone/registry';
import { RouterContextProvider } from 'react-router';
import {
  ploneClientContext,
  ploneContentContext,
} from '@plone/react-router/context';
import { loader } from './content';

const DefaultView = () => null;
const FileView = () => null;

const schema = {
  fieldsets: [{ id: 'default', title: 'Default', fields: ['title'] }],
  properties: { title: { title: 'Title', type: 'string' } },
};

async function load(content: Record<string, unknown>, getType = vi.fn()) {
  const context = new RouterContextProvider();
  context.set(ploneClientContext, { getType } as any);
  context.set(ploneContentContext, content as any);
  const request = new Request('http://example.com/en/item');
  return loader({
    request,
    params: { '*': 'en/item' },
    context,
    pattern: '/*',
    url: new URL(request.url),
  });
}

describe('Content route loader', () => {
  const { defaultView, contentTypesViews, layoutViews } = config.views;

  beforeEach(() => {
    config.views.defaultView = DefaultView;
    config.views.contentTypesViews = { File: FileView };
    config.views.layoutViews = {};
  });

  afterEach(() => {
    config.views.defaultView = defaultView;
    config.views.contentTypesViews = contentTypesViews;
    config.views.layoutViews = layoutViews;
  });

  it('loads the schema of a content without blocks, for the default view', async () => {
    const getType = vi.fn().mockResolvedValue({ data: schema });
    const content = { '@type': 'Dataset', title: 'My dataset' };

    const result = await load(content, getType);

    expect(getType).toHaveBeenCalledWith({ type: 'Dataset' });
    expect(result).toEqual({ content, contentSchema: schema });
  });

  it('does not load it for a content with blocks', async () => {
    const getType = vi.fn();
    const content = {
      '@type': 'Document',
      blocks: {},
      blocks_layout: { items: [] },
    };

    const result = await load(content, getType);

    expect(getType).not.toHaveBeenCalled();
    expect(result).toEqual({ content });
  });

  it('does not load it for a content with a view of its own', async () => {
    const getType = vi.fn();

    await load({ '@type': 'File', title: 'My file' }, getType);

    expect(getType).not.toHaveBeenCalled();
  });

  it('renders the content without its schema when it fails to load', async () => {
    const getType = vi.fn().mockRejectedValue(new Error('Unauthorized'));
    const content = { '@type': 'Dataset', title: 'My dataset' };

    const result = await load(content, getType);

    expect(result).toEqual({ content, contentSchema: undefined });
  });
});
