import { fireEvent, render, screen, within } from '@testing-library/react';
import { axe } from 'jest-axe';
import i18next from 'i18next';
import { I18nextProvider, initReactI18next } from 'react-i18next';
import type { ReactElement } from 'react';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import common from '../../locales/en/common.json';
import { HistoryView } from './HistoryView';
import { ReviewChanges } from './ReviewChanges';
import { versionEntries } from './history';
import { history, node, now, page, schema } from './fixtures';

vi.mock('@plone/icons/svg/chevron-right.svg?react', () => ({
  default: () => null,
}));

const i18n = i18next.createInstance();
i18n.use(initReactI18next).init({
  lng: 'en',
  defaultNS: 'common',
  ns: ['common'],
  // Like in the app: it escapes the values unless a message says otherwise.
  resources: { en: { common } },
  initAsync: false,
});

beforeAll(() => {
  // jsdom doesn't have it, and the dialogs ask for the width of the screen.
  window.matchMedia = ((query: string) => ({
    matches: false,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia;
});

const renderView = (view: ReactElement) =>
  render(<I18nextProvider i18n={i18n}>{view}</I18nextProvider>);

describe('HistoryView', () => {
  const view = (onRevert = vi.fn()) => (
    <HistoryView
      path="/our-team"
      title="Jane's team"
      history={history}
      now={now}
      onRevert={onRevert}
    />
  );

  it('lists the changes', async () => {
    const { container } = renderView(view());
    expect(
      screen.getByRole('heading', { name: `Changes to "Jane's team"` }),
    ).toBeInTheDocument();
    const rows = screen.getAllByRole('row').slice(1);
    expect(rows).toHaveLength(5);
    expect(rows[0]).toHaveTextContent('EditedCurrentJane Editor2 minutes ago');
    // Without a full name, the user's id.
    expect(rows[2]).toHaveTextContent('Publish (Private → Published)admin');
    expect(await axe(container)).toHaveNoViolations();
  });

  it('offers what can be done with each version', async () => {
    renderView(view());
    const open = async (version: number) => {
      fireEvent.click(
        screen.getByRole('button', { name: `Actions for version ${version}` }),
      );
      return screen.getAllByRole('menuitem').map((item) => item.textContent);
    };
    expect(await open(2)).toEqual(['Review changes', 'View this revision']);
    fireEvent.keyDown(screen.getByRole('menu'), { key: 'Escape' });
    expect(await open(0)).toEqual([
      'View this revision',
      'Revert to this version',
    ]);
    fireEvent.keyDown(screen.getByRole('menu'), { key: 'Escape' });
    await open(1);
    expect(
      screen.getByRole('menuitem', { name: 'Review changes' }),
    ).toHaveAttribute('href', '/@@diff/our-team?base=0&compare=1');
    expect(
      screen.getByRole('menuitem', { name: 'View this revision' }),
    ).toHaveAttribute('href', '/our-team?version=1');
  });

  it('asks before it reverts', async () => {
    const onRevert = vi.fn();
    renderView(view(onRevert));
    const ask = async () => {
      fireEvent.click(
        screen.getByRole('button', { name: 'Actions for version 0' }),
      );
      fireEvent.click(
        screen.getByRole('menuitem', { name: 'Revert to this version' }),
      );
      return within(
        await screen.findByRole('dialog', { name: 'Revert to this version?' }),
      );
    };
    fireEvent.click((await ask()).getByRole('button', { name: 'Cancel' }));
    expect(onRevert).not.toHaveBeenCalled();
    fireEvent.click((await ask()).getByRole('button', { name: 'Revert' }));
    expect(onRevert).toHaveBeenCalledExactlyOnceWith(0);
  });
});

describe('ReviewChanges', () => {
  const props = {
    title: 'Our team',
    versions: versionEntries(history),
    schema,
    view: 'split' as const,
    onCompare: vi.fn(),
    onViewChange: vi.fn(),
  };
  const comparison = {
    base: 0,
    compare: 1,
    baseContent: page({ title: 'Our team' }, [node('a', 'p', 'Hello')]),
    compareContent: page({ title: 'Our new team' }, [node('a', 'p', 'Hello')]),
  };

  it('shows what changed, and what was removed and added', async () => {
    const { container } = renderView(
      <ReviewChanges {...props} comparison={comparison} />,
    );
    expect(screen.getByRole('status')).toHaveTextContent('1 change');
    expect(screen.getByRole('heading', { name: 'Title' })).toBeInTheDocument();
    expect(container.querySelector('ins')).toHaveTextContent('Added: new');
    expect(await axe(container)).toHaveNoViolations();
  });

  it('changes the display', async () => {
    renderView(<ReviewChanges {...props} comparison={comparison} />);
    fireEvent.click(screen.getByRole('radio', { name: 'Unified' }));
    expect(props.onViewChange).toHaveBeenCalledWith('unified');
  });

  it('tells when there are no differences, or nothing to compare', () => {
    const { unmount } = renderView(
      <ReviewChanges
        {...props}
        comparison={{ ...comparison, compareContent: comparison.baseContent }}
      />,
    );
    expect(screen.getByText('No differences')).toBeInTheDocument();
    unmount();
    renderView(<ReviewChanges {...props} versions={[]} />);
    expect(screen.getByText('Nothing to compare yet')).toBeInTheDocument();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });
});
