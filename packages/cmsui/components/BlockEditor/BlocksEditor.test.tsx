import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import { FormProvider, useFormStore, type FormApi } from '@plone/helpers';
import BlocksEditor from './BlocksEditor';

const router = vi.hoisted(() => ({
  rootData: undefined as Record<string, unknown> | undefined,
}));

// i18next with the texts of the interface language, and a backend that loads
// another language when asked.
const i18n = vi.hoisted(() => {
  const loaded = new Set<string>();
  const pending: (() => void)[] = [];
  return {
    loaded,
    pending,
    instance: {
      language: 'en',
      languages: ['en'],
      options: { defaultNS: 'common' },
      hasLoadedNamespace: (_ns: string, { lng }: { lng: string }) =>
        loaded.has(lng),
      loadLanguages: vi.fn(
        (lng: string) =>
          new Promise<void>((resolve) => {
            pending.push(() => {
              loaded.add(lng);
              resolve();
            });
          }),
      ),
    },
  };
});

vi.mock('react-router', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react-router')>()),
  useLocation: () => ({ pathname: '/page' }),
  useRouteLoaderData: () => router.rootData,
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n: i18n.instance }),
}));

// Shows the content language the editor gets.
vi.mock('@plone/plate/components/editor', () => ({
  PlateEditor: ({ contentLanguage }: { contentLanguage?: string }) => (
    <div data-testid="editor">{contentLanguage ?? 'none'}</div>
  ),
}));
vi.mock('@plone/plate/config/presets/somersault-editor', () => ({
  default: {},
}));

let form: FormApi<Record<string, unknown>>;

const Editor = ({ values }: { values: Record<string, unknown> }) => {
  form = useFormStore({ key: 'page', initialValues: values });
  return (
    <FormProvider form={form}>
      <BlocksEditor />
    </FormProvider>
  );
};

const renderEditor = (values: Record<string, unknown> = {}) =>
  render(<Editor values={{ title: 'Page', ...values }} />);

const editor = () => screen.queryByTestId('editor')?.textContent ?? null;

const finishLoading = () =>
  act(async () => {
    i18n.pending.splice(0).forEach((finish) => finish());
  });

beforeEach(() => {
  i18n.loaded.clear();
  i18n.loaded.add('en');
  i18n.pending.length = 0;
  i18n.instance.loadLanguages.mockClear();
  router.rootData = { site: { 'plone.default_language': 'en' } };
});

afterEach(() => {
  vi.clearAllMocks();
});

describe('the content language of the blocks editor', () => {
  it('is the language of the page', () => {
    renderEditor({ language: { token: 'en', title: 'English' } });
    expect(editor()).toBe('en');
    expect(i18n.instance.loadLanguages).not.toHaveBeenCalled();
  });

  it('is the language of the container for a new page', () => {
    router.rootData = {
      content: { language: { token: 'en', title: 'English' } },
      site: { 'plone.default_language': 'de' },
    };
    renderEditor();
    expect(editor()).toBe('en');
  });

  it('is the default language of the site for a page without one', () => {
    renderEditor({ language: '' });
    expect(editor()).toBe('en');
  });

  it('opens the editor once the texts of the content language are loaded', async () => {
    renderEditor({ language: { token: 'it', title: 'Italiano' } });
    // Not before: the editor writes the note about skipped cells in the
    // content language when it is created.
    expect(editor()).toBeNull();
    expect(i18n.instance.loadLanguages).toHaveBeenCalledWith('it');

    await finishLoading();
    expect(editor()).toBe('it');
  });

  it('opens the editor at once when the texts were loaded before', async () => {
    i18n.loaded.add('it');
    renderEditor({ language: 'it' });
    await act(async () => {});
    expect(editor()).toBe('it');
    expect(i18n.instance.loadLanguages).not.toHaveBeenCalled();
  });

  it('opens the editor when the texts cannot be loaded', async () => {
    i18n.instance.loadLanguages.mockImplementationOnce(() =>
      Promise.reject(new Error('no texts')),
    );
    renderEditor({ language: 'xx' });
    await act(async () => {});
    expect(editor()).toBe('xx');
  });

  it('follows the Language field, and keeps the editor meanwhile', async () => {
    renderEditor({ language: 'en' });
    expect(editor()).toBe('en');

    act(() =>
      form.setFieldValue('language', { token: 'it', title: 'Italiano' }),
    );
    // The editor stays, with the language it has, until the texts are there.
    expect(editor()).toBe('en');
    await finishLoading();
    expect(editor()).toBe('it');
  });
});
