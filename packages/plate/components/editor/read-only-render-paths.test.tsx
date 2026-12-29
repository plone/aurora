import { beforeAll, describe, expect, it, vi } from 'vitest';
import config from '@plone/registry';
import { fireEvent, render, screen } from '@testing-library/react';
import { createSlatePlugin } from 'platejs';
import { createStaticEditor, serializeHtml } from 'platejs/static';

import { EditorStatic } from '../ui/editor-static';
import { PlateRenderer } from '.';
import { BaseAccordionKit } from './plugins/accordion/accordion-base-kit';
import { BaseBasicBlocksKit } from './plugins/basic-blocks-base-kit';
import { BaseStyleFieldsKit } from './plugins/style-fields-base-kit';
import { BaseTableKit } from './plugins/table-base-kit';

/*
 * The read-only rendering has no DOM to find the path of a node with, so
 * `editor.api.findPath` scans the document. One lookup for every element
 * makes rendering quadratic: plugins take the path that the renderer passes
 * them instead.
 */

const p = (text: string) => ({ type: 'p', children: [{ text }] });
const table = (rows: number) => ({
  type: 'table',
  children: Array.from({ length: rows }, (_, row) => ({
    type: 'tr',
    children: [0, 1, 2].map((col) => ({
      type: 'td',
      // Every other cell is empty.
      children: [p((row + col) % 2 ? `${row}/${col}` : '')],
    })),
  })),
});

const themes = [
  { name: 'default', label: 'Default', style: {} },
  { name: 'sand', label: 'Sand', style: { '--theme-color': '#f5deb3' } },
];
// The registry's definitions of the field, called with the data of the
// container.
const registryThemes = vi.fn((_args: Record<string, unknown>) => themes);

beforeAll(() => {
  config.registerUtility({
    type: 'styleFieldDefinition',
    name: 'theme',
    method: registryThemes as any,
  });
});

// A native block with a style field, and a blocks parent: card › card_body.
const cardPlugins = [
  createSlatePlugin({
    key: 'card',
    node: { isContainer: true, isElement: true },
    options: {
      schema: () => ({
        title: 'Card',
        fieldsets: [{ id: 'default', title: 'Default', fields: ['theme'] }],
        properties: {
          theme: { title: 'Background', default: 'default', styleField: true },
        },
        required: [],
      }),
      container: {
        type: 'card',
        blocksParent: 'card_body',
        allowedBlocks: ['p', 'card'],
        nestable: true,
        label: () => 'Card',
      },
    },
  }),
  createSlatePlugin({
    key: 'card_body',
    node: { isContainer: true, isElement: true },
  }),
];
const card = (extra: Record<string, unknown>, ...blocks: object[]) => ({
  type: 'card',
  ...extra,
  children: [{ type: 'card_body', children: blocks }],
});

const plugins = [
  ...BaseBasicBlocksKit,
  ...BaseTableKit,
  ...BaseStyleFieldsKit,
  ...BaseAccordionKit,
  ...cardPlugins,
];

/** The editors `PlateRenderer` creates, to count their path lookups. */
const countLookups = () => {
  const counter = { lookups: 0 };
  const CountPlugin = createSlatePlugin({
    key: 'countLookups',
  }).overrideEditor(({ api: { findPath } }) => ({
    api: {
      findPath(...args: Parameters<typeof findPath>) {
        counter.lookups += 1;
        return findPath(...args);
      },
    },
  }));
  return { counter, CountPlugin };
};

describe('the read-only rendering', () => {
  it('looks up no path for the elements of a table', () => {
    const { counter, CountPlugin } = countLookups();
    const { container } = render(
      <PlateRenderer
        editorConfig={{ plugins: [...plugins, CountPlugin] }}
        value={[p('Before'), table(30), p('')] as any}
      />,
    );
    expect(container.querySelectorAll('td')).toHaveLength(90);
    expect(counter.lookups).toBe(0);
  });

  it('looks up no path in an HTML export', async () => {
    const editor = createStaticEditor({
      plugins,
      value: [p('Before'), table(30)] as any,
    });
    const findPath = vi.spyOn(editor.api, 'findPath');
    const html = await serializeHtml(editor, { editorComponent: EditorStatic });
    expect(html).toContain('29/2');
    expect(findPath).not.toHaveBeenCalled();
  });

  it('still gives a style field the data of its container', () => {
    const { counter, CountPlugin } = countLookups();
    const { container } = render(
      <PlateRenderer
        editorConfig={{ plugins: [...plugins, CountPlugin] }}
        value={
          [
            card(
              { id: 'outer', theme: 'default' },
              card({ id: 'inner', theme: 'sand' }, p('Hi')),
            ),
          ] as any
        }
      />,
    );
    const inner = container.querySelector<HTMLElement>(
      '.slate-card .slate-card',
    )!;
    expect(inner).toHaveAttribute('data-style-theme', 'sand');
    expect(inner.style.getPropertyValue('--theme-color')).toBe('#f5deb3');
    expect(registryThemes).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ id: 'inner' }),
        container: expect.objectContaining({ id: 'outer' }),
      }),
    );
    expect(counter.lookups).toBe(0);
  });

  it('still marks the empty paragraphs of an accordion panel only', () => {
    const { counter, CountPlugin } = countLookups();
    const { container } = render(
      <PlateRenderer
        editorConfig={{ plugins: [...plugins, CountPlugin] }}
        value={
          [
            p(''),
            {
              type: 'accordion',
              id: 'acc',
              exclusive: true,
              children: [
                {
                  type: 'accordion_panel',
                  id: 'a',
                  startOpen: true,
                  anchor: '',
                  children: [
                    {
                      type: 'accordion_panel_title',
                      children: [{ text: 'Panel' }],
                    },
                    {
                      type: 'accordion_panel_content',
                      children: [p('Text'), p('')],
                    },
                  ],
                },
              ],
            },
          ] as any
        }
      />,
    );
    const paragraphs = [...container.querySelectorAll('.slate-p')];
    expect(paragraphs.map((item) => item.getAttribute('data-empty'))).toEqual([
      null,
      null,
      'true',
    ]);
    expect(counter.lookups).toBe(0);
  });

  describe('of a table that is sorted or filtered', () => {
    const cellOf = (type: string, ...children: object[]) => ({
      type,
      children,
    });
    const panel = {
      type: 'accordion',
      id: 'acc',
      exclusive: true,
      children: [
        {
          type: 'accordion_panel',
          id: 'a',
          startOpen: true,
          anchor: '',
          children: [
            { type: 'accordion_panel_title', children: [{ text: 'Panel' }] },
            {
              type: 'accordion_panel_content',
              children: [p('Text'), p('')],
            },
          ],
        },
      ],
    };
    // The last body row sorts first. It has an accordion, and a card in a
    // card.
    const sortable = (rows: number) => ({
      type: 'table',
      children: [
        {
          type: 'tr',
          children: [cellOf('th', p('Name')), cellOf('th', p('Amount'))],
        },
        ...Array.from({ length: rows }, (_, row) => ({
          type: 'tr',
          children: [cellOf('td', p(`Row ${row}`)), cellOf('td', p('1'))],
        })),
        {
          type: 'tr',
          children: [
            cellOf(
              'td',
              p('Alpha'),
              panel,
              card(
                { id: 'outer', theme: 'default' },
                card({ id: 'inner', theme: 'sand' }, p('Hi')),
              ),
            ),
            cellOf('td', p('2')),
          ],
        },
        {
          type: 'tr',
          footer: true,
          children: [
            cellOf('td', p('Total')),
            { type: 'td', calc: 'sum', children: [p(String(rows + 2))] },
          ],
        },
      ],
    });
    const renderTable = (rows: number) => {
      const { counter, CountPlugin } = countLookups();
      const view = render(
        <PlateRenderer
          editorConfig={{ plugins: [...plugins, CountPlugin] }}
          value={[p('Before'), sortable(rows)] as any}
        />,
      );
      return { ...view, counter };
    };
    const firstNames = (container: HTMLElement) =>
      [...container.querySelectorAll('tr')]
        .slice(0, 3)
        .map((row) => row.querySelector('.slate-p')!.textContent);
    /** What depends on the path of the elements in the moved row. */
    const expectRightPaths = (container: HTMLElement) => {
      const paragraphs = [
        ...container.querySelectorAll(
          '.slate-accordion_panel_content .slate-p',
        ),
      ];
      expect(paragraphs.map((item) => item.getAttribute('data-empty'))).toEqual(
        [null, 'true'],
      );
      expect(
        container.querySelector('.slate-card .slate-card'),
      ).toHaveAttribute('data-style-theme', 'sand');
      expect(registryThemes).toHaveBeenLastCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ id: 'inner' }),
          container: expect.objectContaining({ id: 'outer' }),
        }),
      );
    };

    it('are the paths of the document after sorting, without a lookup', () => {
      const { container, counter } = renderTable(30);
      expectRightPaths(container);

      registryThemes.mockClear();
      fireEvent.click(screen.getByRole('button', { name: 'Sort by Name' }));
      expect(firstNames(container)).toEqual(['Name', 'Alpha', 'Row 0']);
      expectRightPaths(container);
      expect(counter.lookups).toBe(0);
    });

    it('are the paths of the document after filtering', () => {
      const lookupsWith = (rows: number) => {
        const { container, counter, unmount } = renderTable(rows);
        registryThemes.mockClear();
        fireEvent.change(screen.getByRole('searchbox'), {
          target: { value: 'alpha' },
        });
        expect(firstNames(container)).toEqual(['Name', 'Alpha', 'Total']);
        expectRightPaths(container);
        // The footer row shows the result over the rows that match.
        expect(container.querySelector('tr:last-child')).toHaveTextContent(
          'Total2',
        );
        unmount();
        return counter.lookups;
      };
      // The cell with the new result and what is in it are not in the
      // document, so their paths are looked up. That does not grow with the
      // table.
      const few = lookupsWith(8);
      expect(lookupsWith(60)).toBe(few);
      expect(few).toBeLessThanOrEqual(12);
    });
  });
});
