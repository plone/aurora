import * as React from 'react';
import { act, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  LANGUAGE_NOT_LOADED,
  useLoadLanguage,
  useLoadedLanguage,
} from './loadedLanguage';

// An i18next with the texts of the interface language, and a backend that
// loads another language when asked.
const loaded = new Set<string>();
const pending: (() => void)[] = [];
const i18n = {
  languages: ['en'],
  options: { defaultNS: 'common' },
  hasLoadedNamespace: (_ns: unknown, { lng }: { lng: string }) =>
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
};

const finishLoading = () =>
  act(async () => {
    pending.splice(0).forEach((finish) => finish());
  });

beforeEach(() => {
  loaded.clear();
  loaded.add('en');
  pending.length = 0;
  i18n.loadLanguages.mockClear();
});

const Loaded = ({
  language,
  loader = i18n,
}: {
  language?: string;
  loader?: typeof i18n | Record<string, never>;
}) => {
  const result = useLoadedLanguage(loader, language);
  return (
    <p data-testid="language">
      {result === LANGUAGE_NOT_LOADED ? 'not loaded' : (result ?? 'none')}
    </p>
  );
};

const shown = () => screen.getByTestId('language').textContent;

describe('useLoadedLanguage', () => {
  it('has a language of the interface at once', () => {
    render(<Loaded language="en" />);
    expect(shown()).toBe('en');
    expect(i18n.loadLanguages).not.toHaveBeenCalled();
  });

  it('has no language to wait for without one', () => {
    render(<Loaded />);
    expect(shown()).toBe('none');
  });

  it('waits for the texts of another language', async () => {
    render(<Loaded language="it" />);
    expect(shown()).toBe('not loaded');
    expect(i18n.loadLanguages).toHaveBeenCalledWith('it');
    await finishLoading();
    expect(shown()).toBe('it');
  });

  it('keeps the language before while a new one loads', async () => {
    const { rerender } = render(<Loaded language="en" />);
    rerender(<Loaded language="it" />);
    expect(shown()).toBe('en');
    await finishLoading();
    expect(shown()).toBe('it');
  });

  it('does not take a language that was asked for before the current one', async () => {
    const { rerender } = render(<Loaded language="it" />);
    rerender(<Loaded language="en" />);
    expect(shown()).toBe('en');
    await finishLoading();
    expect(shown()).toBe('en');
  });

  it('takes a language whose texts cannot be loaded', async () => {
    i18n.loadLanguages.mockImplementationOnce(() =>
      Promise.reject(new Error('no texts')),
    );
    render(<Loaded language="xx" />);
    await act(async () => {});
    expect(shown()).toBe('xx');
  });

  it('does not wait without something that loads languages', () => {
    render(<Loaded language="it" loader={{}} />);
    expect(shown()).toBe('it');
  });
});

describe('useLoadLanguage', () => {
  const Load = ({ language }: { language?: string }) => {
    useLoadLanguage(i18n, language);
    return <p>shown</p>;
  };

  it('loads the texts of another language and renders meanwhile', async () => {
    render(<Load language="it" />);
    expect(screen.getByText('shown')).toBeTruthy();
    expect(i18n.loadLanguages).toHaveBeenCalledWith('it');
    await finishLoading();
    expect(loaded.has('it')).toBe(true);
  });

  it('loads nothing for a loaded language, or without one', () => {
    const { rerender } = render(<Load language="en" />);
    rerender(<Load />);
    expect(i18n.loadLanguages).not.toHaveBeenCalled();
  });
});
