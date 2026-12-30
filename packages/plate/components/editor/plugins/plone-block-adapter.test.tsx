import { render } from '@testing-library/react';
import { PLONE_BLOCK_TYPE } from '@plone/helpers';
import { Plate, PlateContent, usePlateEditor } from 'platejs/react';
import { describe, expect, it, vi } from 'vitest';

import { PloneBlockAdapterPlugin } from './plone-block-adapter';
import { PloneBlockAdapterRendererPlugin } from './plone-block-adapter-renderer';

const { Variation, variations } = vi.hoisted(() => ({
  Variation: ({ variation }: any) => <p>{variation?.title}</p>,
  variations: [
    { id: 'default', title: 'The default', isDefault: true },
    { id: 'summary', title: 'The summary' },
  ],
}));

vi.mock('@plone/registry', () => ({
  default: {
    blocks: {
      blocksConfig: {
        image: { edit: () => <img alt="Plone block content" /> },
        listing: { view: Variation, variations },
        editable: { edit: Variation, view: () => null, variations },
      },
    },
    settings: {},
  },
}));

const value = [
  {
    type: PLONE_BLOCK_TYPE,
    '@type': 'image',
    children: [{ text: '' }],
  },
];

let editorRef: ReturnType<typeof usePlateEditor> | null = null;

function Editor() {
  const editor = usePlateEditor({
    plugins: [PloneBlockAdapterPlugin],
    value,
  });
  editorRef = editor;

  return (
    <Plate editor={editor}>
      <PlateContent />
    </Plate>
  );
}

describe('PloneBlockAdapterElement', () => {
  it('renders the void spacer text so Slate can resolve its DOM node', () => {
    const { container, getByAltText } = render(<Editor />);

    expect(getByAltText('Plone block content')).toBeTruthy();
    expect(container.querySelector('[data-slate-spacer]')).not.toBeNull();

    // Dragging a block calls `setFragmentData`, which resolves the DOM node
    // of the void's text child and throws when it is not rendered.
    const text = (editorRef!.children[0] as any).children[0];
    expect(() => editorRef!.api.toDOMNode(text)).not.toThrow();
  });
});

describe('the variation of a Plone block', () => {
  const titleOf = (plugin: any, type: string, variation?: string) => {
    function VariationEditor() {
      const editor = usePlateEditor({
        plugins: [plugin],
        value: [
          {
            type: PLONE_BLOCK_TYPE,
            '@type': type,
            variation,
            children: [{ text: '' }],
          },
        ],
      });
      return (
        <Plate editor={editor}>
          <PlateContent />
        </Plate>
      );
    }
    const { container, unmount } = render(<VariationEditor />);
    const title = container.querySelector('p')?.textContent;
    unmount();
    return title;
  };

  it.each([
    ['the edit in the editor', PloneBlockAdapterPlugin, 'editable'],
    ['the view in the editor', PloneBlockAdapterPlugin, 'listing'],
    ['the published view', PloneBlockAdapterRendererPlugin, 'listing'],
  ])('is passed to %s', (_name, plugin, type) => {
    expect(titleOf(plugin, type, 'summary')).toBe('The summary');
    expect(titleOf(plugin, type)).toBe('The default');
    expect(titleOf(plugin, type, 'unknown')).toBe('The default');
  });
});

describe('a block that is not registered', () => {
  const renderUnknown = (plugin: any) => {
    function UnknownEditor() {
      const editor = usePlateEditor({
        plugins: [plugin],
        value: [
          {
            type: PLONE_BLOCK_TYPE,
            '@type': 'search',
            children: [{ text: '' }],
          },
        ],
      });
      return (
        <Plate editor={editor}>
          <PlateContent />
        </Plate>
      );
    }
    return render(<UnknownEditor />);
  };

  it('shows its type in the editor, and can be selected', () => {
    const { container, getByRole } = renderUnknown(PloneBlockAdapterPlugin);

    expect(getByRole('group', { name: 'Unknown block: search' })).toBeTruthy();
    expect(container.querySelector('[data-slate-spacer]')).not.toBeNull();
  });

  it('is hidden in the published view', () => {
    const { container, queryByText } = renderUnknown(
      PloneBlockAdapterRendererPlugin,
    );

    expect(queryByText(/search/)).toBeNull();
    expect(
      container.querySelector('[data-slate-node="element"]'),
    ).toHaveProperty('hidden', true);
  });
});
