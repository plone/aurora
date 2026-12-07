import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import config from '@plone/registry';
import type { Content } from '@plone/types';
import type { Location } from 'react-router';
import installSettings from './settings';
import installSlots from './slots';
import Breadcrumbs from '../slots/Breadcrumbs';

const location = { pathname: '/landing', search: '' } as Location;

function breadcrumbsShownFor(type: string): boolean {
  const content = { '@type': type } as Content;
  const components = config.getSlot('header', { content, location }) ?? [];
  return components.some(({ component }) => component === Breadcrumbs);
}

describe('Breadcrumbs slot and config.settings.hideBreadcrumbs', () => {
  let defaults: string[];

  beforeEach(() => {
    installSettings(config);
    installSlots(config);
    defaults = config.settings.hideBreadcrumbs;
  });

  afterEach(() => {
    config.slots = {};
    config.settings.hideBreadcrumbs = defaults;
  });

  it('shows breadcrumbs for a type outside the list', () => {
    expect(breadcrumbsShownFor('Landing Page')).toBe(true);
  });

  it('hides breadcrumbs for a type that an add-on adds to a new list', () => {
    config.settings.hideBreadcrumbs = [...defaults, 'Landing Page'];

    expect(breadcrumbsShownFor('Landing Page')).toBe(false);
    expect(breadcrumbsShownFor('Document')).toBe(true);
  });

  it('hides breadcrumbs for a type that an add-on adds in place', () => {
    config.settings.hideBreadcrumbs.push('Landing Page');

    expect(breadcrumbsShownFor('Landing Page')).toBe(false);
  });
});
