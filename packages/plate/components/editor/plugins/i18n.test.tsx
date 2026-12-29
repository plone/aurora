import config from '@plone/registry';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createPlateEditor } from 'platejs/react';

import {
  I18nPlugin,
  fallbackTranslate,
  getContentLanguage,
  getHostContentLanguage,
  getTranslation,
  warnOfMissingContentLanguage,
  translationFromIntl,
  type TranslateFunction,
} from './i18n';
import { getDefaultSlashMenuGroups } from './slash-menu';

const upper: TranslateFunction = (key, options) =>
  (options?.defaultValue ?? key).toUpperCase();

describe('i18n plugin', () => {
  it('falls back to the default value and fills placeholders', () => {
    expect(
      fallbackTranslate('x', {
        defaultValue: 'Hello {{name}}, {{ missing }}',
        name: 'Plone',
      }),
    ).toBe('Hello Plone, {{ missing }}');
  });

  it('falls back to the key without a default value', () => {
    expect(fallbackTranslate('plate.x')).toBe('plate.x');
  });

  it('adapts a react-intl like object', () => {
    const calls: unknown[] = [];
    const { t, language } = translationFromIntl({
      locale: 'de',
      formatMessage: (message, values) => {
        calls.push([message, values]);
        return 'ok';
      },
    });

    expect(t('a.b', { defaultValue: 'Hi {{ name }}', name: 'Plone' })).toBe(
      'ok',
    );
    expect(calls).toEqual([
      [{ id: 'a.b', defaultMessage: 'Hi {name}' }, { name: 'Plone' }],
    ]);
    expect(language).toBe('de');
  });

  it('does not pass the `lng` option to a react-intl like object', () => {
    const calls: unknown[] = [];
    const { t } = translationFromIntl({
      locale: 'en',
      formatMessage: (_message, values) => {
        calls.push(values);
        return 'ok';
      },
    });

    t('a.b', { defaultValue: '{{count}} skipped', count: 1, lng: 'de' });
    expect(calls).toEqual([{ count: 1 }]);
  });

  it('resolves the content language from the editor', () => {
    const editor = createPlateEditor({
      plugins: [I18nPlugin.configure({ options: { language: 'it' } })],
    });

    // Not the language of the interface.
    expect(getContentLanguage(editor)).toBe('en');
    editor.setOption(I18nPlugin, 'contentLanguage', 'de');
    expect(getContentLanguage(editor)).toBe('de');
    expect(getContentLanguage(createPlateEditor())).toBe('en');
  });

  describe('without a content language from the host', () => {
    const warning = () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      return warn;
    };

    afterEach(() => {
      vi.unstubAllEnvs();
      vi.restoreAllMocks();
    });

    it('warns once for an editor, in development', () => {
      vi.stubEnv('NODE_ENV', 'development');
      const warn = warning();
      const editor = createPlateEditor({ plugins: [I18nPlugin] });
      warnOfMissingContentLanguage(editor);
      warnOfMissingContentLanguage(editor);
      expect(warn).toHaveBeenCalledTimes(1);
      expect(warn.mock.calls[0][0]).toContain('`contentLanguage`');
      expect(warn.mock.calls[0][0]).toContain('English notation');

      warnOfMissingContentLanguage(createPlateEditor());
      expect(warn).toHaveBeenCalledTimes(2);
    });

    it('does not warn with one', () => {
      vi.stubEnv('NODE_ENV', 'development');
      const warn = warning();
      warnOfMissingContentLanguage(
        createPlateEditor({
          plugins: [
            I18nPlugin.configure({ options: { contentLanguage: 'de' } }),
          ],
        }),
      );
      // A renderer keeps it outside of the editor.
      warnOfMissingContentLanguage(createPlateEditor(), 'de');
      expect(warn).not.toHaveBeenCalled();
    });

    it('takes an empty content language as none', () => {
      vi.stubEnv('NODE_ENV', 'development');
      const warn = warning();
      const editor = createPlateEditor({
        plugins: [I18nPlugin.configure({ options: { contentLanguage: '' } })],
      });
      expect(getHostContentLanguage(editor)).toBeUndefined();
      expect(getContentLanguage(editor)).toBe('en');
      warnOfMissingContentLanguage(editor);
      expect(warn).toHaveBeenCalledTimes(1);
    });

    it('does not warn outside of development', () => {
      const warn = warning();
      warnOfMissingContentLanguage(createPlateEditor());
      vi.stubEnv('NODE_ENV', 'production');
      warnOfMissingContentLanguage(createPlateEditor());
      expect(warn).not.toHaveBeenCalled();
    });
  });

  it('resolves the current translation from the editor', () => {
    const editor = createPlateEditor({ plugins: [I18nPlugin] });
    const options = { defaultValue: 'Text' };

    expect(getTranslation(editor).t('x', options)).toBe('Text');
    expect(getTranslation(editor).i18n.language).toBe('en');

    editor.setOption(I18nPlugin, 't', upper);
    editor.setOption(I18nPlugin, 'language', 'it');

    expect(getTranslation(editor).t('x', options)).toBe('TEXT');
    expect(getTranslation(editor).i18n.language).toBe('it');
  });

  it('uses the defaults when the plugin is missing', () => {
    const { t, i18n } = getTranslation(createPlateEditor());

    expect(t('x', { defaultValue: 'Text' })).toBe('Text');
    expect(i18n.language).toBe('en');
  });

  it('translates the default slash menu labels', () => {
    const editor = createPlateEditor();
    const { plateBlocksConfig } = config.blocks;
    config.blocks.plateBlocksConfig = {
      h2: { group: 'text' },
      title: { group: 'text' },
    };
    const groups = getDefaultSlashMenuGroups(editor, {
      hasTitleBlock: false,
      t: upper,
    });
    config.blocks.plateBlocksConfig = plateBlocksConfig;
    const textBlocks = groups.find((group) => group.group === 'Text blocks');

    expect(textBlocks?.label).toBe('TEXT BLOCKS');
    expect(textBlocks?.items.map((item) => item.label)).toContain('HEADING 2');
    expect(textBlocks?.items.map((item) => item.label)).toContain('TITLE');
  });
});
