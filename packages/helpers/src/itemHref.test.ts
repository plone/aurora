import { afterEach, describe, expect, it } from 'vitest';
import config from '@plone/registry';
import { getItemHref } from './itemHref';

const file = { '@id': 'http://localhost/site/report', '@type': 'File' };
const page = { '@id': 'http://localhost/site/page', '@type': 'Document' };

describe('getItemHref', () => {
  afterEach(() => {
    config.settings.downloadableObjects = [];
    config.settings.viewableInBrowserObjects = [];
  });

  it('gives the @id to a signed-in user, whatever the type', () => {
    config.settings.downloadableObjects = ['File'];
    config.settings.viewableInBrowserObjects = ['File'];

    expect(getItemHref(file, false)).toBe(file['@id']);
  });

  it('points an anonymous user at the file of a downloadable type', () => {
    config.settings.downloadableObjects = ['File'];

    expect(getItemHref(file, true)).toBe(`${file['@id']}/@@download/file`);
  });

  it('points an anonymous user at the file of a viewable type', () => {
    config.settings.viewableInBrowserObjects = ['File'];

    expect(getItemHref(file, true)).toBe(`${file['@id']}/@@display-file/file`);
  });

  it('lets the viewable list win when a type is in both lists', () => {
    config.settings.downloadableObjects = ['File'];
    config.settings.viewableInBrowserObjects = ['File'];

    expect(getItemHref(file, true)).toBe(`${file['@id']}/@@display-file/file`);
  });

  it('keeps the @id of a type in neither list', () => {
    config.settings.downloadableObjects = ['File'];

    expect(getItemHref(page, true)).toBe(page['@id']);
  });

  it('keeps the @id of an item without a type', () => {
    config.settings.downloadableObjects = ['File'];

    expect(getItemHref({ '@id': 'http://localhost/site/x' }, true)).toBe(
      'http://localhost/site/x',
    );
  });
});
