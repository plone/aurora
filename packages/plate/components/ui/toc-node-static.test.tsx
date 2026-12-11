import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { createStaticEditor, PlateStatic } from 'platejs/static';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { BaseBasicBlocksKit } from '../editor/plugins/basic-blocks-base-kit';
import { BaseTocKit } from '../editor/plugins/toc-base-kit';

const value = [
  { id: 'title', type: 'title', children: [{ text: 'Project Goals' }] },
  { id: 'toc', type: 'toc', children: [{ text: '' }] },
  { id: 'h-1', type: 'h2', children: [{ text: 'Project Goals' }] },
  { id: 'h-2', type: 'h3', children: [{ text: 'Übersicht' }] },
  { id: 'h-3', type: 'h2', children: [{ text: 'Project Goals' }] },
  { id: 'h-4', type: 'h2', children: [{ text: 'Main' }] },
];

const render = (nodes: typeof value = value) => {
  const editor = createStaticEditor({
    plugins: [...BaseBasicBlocksKit, ...BaseTocKit],
    value: nodes,
  });
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);
  act(() => root.render(<PlateStatic editor={editor} />));
  return { container, unmount: () => act(() => root.unmount()) };
};

const headingIds = (container: HTMLElement) =>
  [...container.querySelectorAll('h2, h3')].map((h) => h.id);

const tocItem = (container: HTMLElement, title: string, index = 0) =>
  [...container.querySelectorAll<HTMLButtonElement>('.block-toc__item')].filter(
    (item) => item.textContent === title,
  )[index];

describe('table of contents', () => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

  beforeEach(() => {
    Element.prototype.scrollIntoView = vi.fn();
  });

  afterEach(() => {
    document.body.innerHTML = '';
    window.history.replaceState(null, '', '/');
  });

  it('gives the headings anchors made from their titles', () => {
    const { container, unmount } = render();

    expect(headingIds(container)).toEqual([
      'project-goals',
      'ubersicht',
      'project-goals-1',
      'main',
    ]);
    unmount();
  });

  it('shows the anchor of the clicked heading in the URL', () => {
    const { container, unmount } = render();

    act(() => tocItem(container, 'Project Goals', 2).click());

    expect(window.location.hash).toBe('#project-goals-1');
    unmount();
  });

  it('only links to anchors that a heading renders', () => {
    const { container, unmount } = render();

    // The title is the first "Project Goals" entry, and renders no anchor.
    act(() => tocItem(container, 'Project Goals', 0).click());

    expect(window.location.hash).toBe('');
    unmount();
  });

  it('keeps the history state of the router', () => {
    window.history.replaceState({ key: 'abc', idx: 3 }, '', '/');
    const { container, unmount } = render();

    act(() => tocItem(container, 'Main').click());

    expect(window.location.hash).toBe('#main');
    expect(window.history.state).toEqual({ key: 'abc', idx: 3 });
    unmount();
  });

  it('lists headings without ids, without key warnings', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { container, unmount } = render(
      value.map(({ id: _id, ...node }) => node) as typeof value,
    );

    expect(container.querySelectorAll('.block-toc__item')).toHaveLength(5);
    expect(headingIds(container)).toEqual(['', '', '', '']);
    expect(error).not.toHaveBeenCalled();
    error.mockRestore();
    unmount();
  });
});
