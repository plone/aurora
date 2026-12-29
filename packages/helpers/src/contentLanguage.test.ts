import { describe, expect, it } from 'vitest';
import { getContentLanguage } from './contentLanguage';

describe('getContentLanguage', () => {
  const site = { 'plone.default_language': 'de' };

  it('takes the language of the content', () => {
    expect(getContentLanguage({ token: 'it', title: 'Italiano' }, site)).toBe(
      'it',
    );
    expect(getContentLanguage('en', site)).toBe('en');
  });

  it('takes the default language of the site for content without one', () => {
    expect(getContentLanguage('', site)).toBe('de');
    expect(getContentLanguage(null, site)).toBe('de');
    expect(getContentLanguage(undefined, site)).toBe('de');
    expect(getContentLanguage({ token: '', title: '' }, site)).toBe('de');
  });

  it('is undefined when nothing is known', () => {
    expect(getContentLanguage(undefined)).toBeUndefined();
    expect(getContentLanguage('', {})).toBeUndefined();
  });
});
