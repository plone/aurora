import { describe, expect, it } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { Plate, PlateContent, createPlateEditor } from 'platejs/react';

import { BaseBasicBlocksKit } from '../basic-blocks-base-kit';
import { getDefaultSlashMenuGroups } from '../slash-menu';
import { handleAccordionKeyDown } from './accordion-editor-plugin';
import { AccordionKit } from './accordion-kit';
import {
  enterPanel,
  insertAccordion,
  insertAccordionPanel,
  getSettingsTarget,
  isPanelOpen,
  moveCaretOutOfAccordion,
  setAllPanelsOpen,
  setPanelOpen,
} from './editor-transforms';

const p = (text: string, extra: object = {}) => ({
  type: 'p',
  children: [{ text }],
  ...extra,
});
const panel = (id: string, title: string, ...blocks: object[]) => ({
  type: 'accordion_panel',
  id,
  startOpen: false,
  anchor: '',
  children: [
    { type: 'accordion_panel_title', children: [{ text: title }] },
    {
      type: 'accordion_panel_content',
      children: blocks.length ? blocks : [p('')],
    },
  ],
});
const accordion = (...panels: object[]) => ({
  type: 'accordion',
  id: 'acc',
  exclusive: true,
  children: panels,
});

const createEditor = (value: object[]) =>
  createPlateEditor({
    plugins: [...BaseBasicBlocksKit, ...AccordionKit],
    value: structuredClone(value) as any,
  });

const key = (name: string) => {
  let prevented = false;
  return {
    event: {
      key: name,
      shiftKey: false,
      altKey: false,
      preventDefault: () => {
        prevented = true;
      },
    },
    prevented: () => prevented,
  };
};

describe('accordion editing operations', () => {
  it('opens and closes panels in the editor only, never in the value', () => {
    const editor = createEditor([accordion(panel('a', 'A'), panel('b', 'B'))]);
    const before = structuredClone(editor.children);

    expect(isPanelOpen(editor, 'a')).toBe(true);
    setPanelOpen(editor, [0, 0], false);
    expect(isPanelOpen(editor, 'a')).toBe(false);
    expect(isPanelOpen(editor, 'b')).toBe(true);
    expect(editor.children).toEqual(before);

    setPanelOpen(editor, [0, 0], true);
    expect(isPanelOpen(editor, 'a')).toBe(true);
  });

  it('opens and closes every panel', () => {
    const editor = createEditor([accordion(panel('a', 'A'), panel('b', 'B'))]);

    setAllPanelsOpen(editor, [0], false);
    expect([isPanelOpen(editor, 'a'), isPanelOpen(editor, 'b')]).toEqual([
      false,
      false,
    ]);
    setAllPanelsOpen(editor, [0], true);
    expect([isPanelOpen(editor, 'a'), isPanelOpen(editor, 'b')]).toEqual([
      true,
      true,
    ]);
  });

  it('moves the selection to the title of a panel it closes', () => {
    const editor = createEditor([accordion(panel('a', 'Title', p('Body')))]);
    editor.tf.select(editor.api.start([0, 0, 1, 0]));

    setPanelOpen(editor, [0, 0], false);

    expect(editor.selection?.anchor).toEqual(editor.api.end([0, 0, 0]));
  });

  it('keeps the selection when it closes another panel', () => {
    const editor = createEditor([
      accordion(panel('a', 'A', p('One')), panel('b', 'B', p('Two'))),
    ]);
    editor.tf.select(editor.api.start([0, 1, 1, 0]));

    setPanelOpen(editor, [0, 0], false);

    expect(editor.selection?.anchor.path).toEqual([0, 1, 1, 0, 0]);
  });

  it('inserts an open panel and puts the caret in its title', () => {
    const editor = createEditor([accordion(panel('a', 'A'), panel('b', 'B'))]);

    insertAccordionPanel(editor, [0], 1);

    const inserted = (editor.children[0] as any).children[1];
    expect(inserted).toMatchObject({
      type: 'accordion_panel',
      startOpen: false,
      anchor: '',
      children: [
        { type: 'accordion_panel_title', children: [{ text: '' }] },
        { type: 'accordion_panel_content', children: [p('')] },
      ],
    });
    expect(isPanelOpen(editor, inserted.id)).toBe(true);
    expect(editor.selection?.anchor.path).toEqual([0, 1, 0, 0]);
  });

  it('inserts an accordion after the current block', () => {
    const editor = createEditor([p('Before'), p('After')]);
    editor.tf.select(editor.api.start([0]));

    insertAccordion(editor);

    expect((editor.children as any[]).map((node) => node.type)).toEqual([
      'p',
      'accordion',
      'p',
    ]);
    expect(editor.selection?.anchor.path).toEqual([1, 0, 0, 0]);
  });

  it('opens a panel and moves into its first block', () => {
    const editor = createEditor([accordion(panel('a', 'A', p('First')))]);
    setPanelOpen(editor, [0, 0], false);

    enterPanel(editor, [0, 0]);

    expect(isPanelOpen(editor, 'a')).toBe(true);
    expect(editor.selection?.anchor).toEqual(editor.api.start([0, 0, 1, 0]));
  });

  it('moves the caret before or after an accordion', () => {
    const editor = createEditor([p('Before'), accordion(panel('a', 'A'))]);

    expect(moveCaretOutOfAccordion(editor, [1], 'before')).toBe(true);
    expect(editor.selection?.anchor).toEqual(editor.api.end([0]));

    // With no block after the accordion, a paragraph is added.
    expect(moveCaretOutOfAccordion(editor, [1], 'after')).toBe(true);
    expect(editor.children).toHaveLength(3);
    expect(editor.children[2]).toMatchObject({ type: 'p' });
    expect(editor.selection?.anchor).toEqual(editor.api.start([2]));

    const first = createEditor([accordion(panel('a', 'A'))]);
    expect(moveCaretOutOfAccordion(first, [0], 'before')).toBe(false);
  });
});

describe('accordion keyboard', () => {
  it('moves from a title into the panel on Enter', () => {
    const editor = createEditor([accordion(panel('a', 'Title', p('Body')))]);
    editor.tf.select(editor.api.end([0, 0, 0]));
    const { event, prevented } = key('Enter');

    expect(handleAccordionKeyDown(editor, event)).toBe(true);
    expect(prevented()).toBe(true);
    expect(editor.selection?.anchor).toEqual(editor.api.start([0, 0, 1, 0]));
  });

  it('never merges a title with what comes before or after it', () => {
    const editor = createEditor([
      accordion(panel('a', 'A', p('One')), panel('b', 'B')),
    ]);

    editor.tf.select(editor.api.start([0, 1, 0]));
    const backspace = key('Backspace');
    expect(handleAccordionKeyDown(editor, backspace.event)).toBe(true);
    expect(backspace.prevented()).toBe(true);

    editor.tf.select(editor.api.end([0, 0, 0]));
    const del = key('Delete');
    expect(handleAccordionKeyDown(editor, del.event)).toBe(true);
    expect(del.prevented()).toBe(true);

    // Inside the title, the keys work as usual.
    editor.tf.select({ path: [0, 0, 0, 0], offset: 1 });
    expect(handleAccordionKeyDown(editor, key('Backspace').event)).toBe(false);
  });

  it('moves to the title on Backspace at the start of the first block', () => {
    const editor = createEditor([accordion(panel('a', 'Title', p('Body')))]);
    editor.tf.select(editor.api.start([0, 0, 1, 0]));
    const { event, prevented } = key('Backspace');

    expect(handleAccordionKeyDown(editor, event)).toBe(true);
    expect(prevented()).toBe(true);
    expect(editor.selection?.anchor).toEqual(editor.api.end([0, 0, 0]));
  });

  it('lets a list item at the start of a panel outdent as usual', () => {
    const editor = createEditor([
      accordion(
        panel('a', 'Title', p('Item', { indent: 1, listStyleType: 'disc' })),
      ),
    ]);
    editor.tf.select(editor.api.start([0, 0, 1, 0]));

    expect(handleAccordionKeyDown(editor, key('Backspace').event)).toBe(false);
  });

  it('does nothing on Delete at the end of the last block of a panel', () => {
    const editor = createEditor([
      accordion(panel('a', 'A', p('One'), p('Two')), panel('b', 'B')),
    ]);

    editor.tf.select(editor.api.end([0, 0, 1, 1]));
    const { event, prevented } = key('Delete');
    expect(handleAccordionKeyDown(editor, event)).toBe(true);
    expect(prevented()).toBe(true);

    // Between blocks of a panel, Delete merges them as usual.
    editor.tf.select(editor.api.end([0, 0, 1, 0]));
    expect(handleAccordionKeyDown(editor, key('Delete').event)).toBe(false);
  });

  it('keeps the block after an accordion out of it on Backspace', () => {
    const editor = createEditor([
      accordion(panel('a', 'A', p('One')), panel('b', 'B', p('Two'))),
      p('After'),
    ]);
    setPanelOpen(editor, [0, 1], false);
    editor.tf.select(editor.api.start([1]));
    const { event, prevented } = key('Backspace');

    expect(handleAccordionKeyDown(editor, event)).toBe(true);
    expect(prevented()).toBe(true);
    expect(editor.children[1]).toMatchObject(p('After'));
    expect((editor.children[0] as any).children[1].children[1]).toMatchObject({
      children: [p('Two')],
    });
    // The caret goes to the end of the last panel, which opens.
    expect(editor.selection?.anchor).toEqual(editor.api.end([0, 1, 1, 0]));
    expect(isPanelOpen(editor, 'b')).toBe(true);
  });

  it('removes an empty block after an accordion on Backspace', () => {
    const editor = createEditor([
      accordion(panel('a', 'A', p('One'))),
      p(''),
      p('Next'),
    ]);
    editor.tf.select(editor.api.start([1]));

    expect(handleAccordionKeyDown(editor, key('Backspace').event)).toBe(true);
    expect(editor.children).toHaveLength(2);
    expect(editor.children[1]).toMatchObject(p('Next'));
    expect(editor.selection?.anchor).toEqual(editor.api.end([0, 0, 1, 0]));
  });

  it('keeps the first title in its accordion on Delete before it', () => {
    const editor = createEditor([
      p('Before'),
      accordion(panel('a', 'Title', p('One'))),
    ]);
    editor.tf.select(editor.api.end([0]));
    const { event, prevented } = key('Delete');

    expect(handleAccordionKeyDown(editor, event)).toBe(true);
    expect(prevented()).toBe(true);
    expect(editor.children[0]).toMatchObject(p('Before'));
    expect((editor.children[1] as any).children[0].children[0]).toMatchObject({
      children: [{ text: 'Title' }],
    });
  });

  it('removes an empty block before an accordion on Delete', () => {
    const editor = createEditor([p(''), accordion(panel('a', 'Title'))]);
    editor.tf.select(editor.api.start([0]));

    expect(handleAccordionKeyDown(editor, key('Delete').event)).toBe(true);
    expect(editor.children).toHaveLength(1);
    expect(editor.selection?.anchor).toEqual(editor.api.start([0, 0, 0]));
  });

  it('leaves the keys alone away from the edges of the blocks around it', () => {
    const editor = createEditor([
      p('Before'),
      accordion(panel('a', 'Title')),
      p('After', { indent: 1, listStyleType: 'disc' }),
    ]);

    editor.tf.select({ path: [0, 0], offset: 2 });
    expect(handleAccordionKeyDown(editor, key('Delete').event)).toBe(false);
    // List items outdent first, as anywhere else.
    editor.tf.select(editor.api.start([2]));
    expect(handleAccordionKeyDown(editor, key('Backspace').event)).toBe(false);
  });
});

describe('accordion slash menu item', () => {
  const items = (editor: any, container?: { type: string }) =>
    getDefaultSlashMenuGroups(editor, { hasTitleBlock: true, container })
      .flatMap((group) => group.items)
      .map((item) => item.value);

  it('offers the accordion in editors that have it', () => {
    expect(items(createEditor([p('')]))).toContain('accordion');
  });

  it('does not offer the accordion inside an accordion', () => {
    expect(items(createEditor([p('')]), { type: 'accordion' })).not.toContain(
      'accordion',
    );
  });

  it('does not offer the accordion in editors that lack it', () => {
    const editor = createPlateEditor({ plugins: BaseBasicBlocksKit });
    expect(items(editor)).not.toContain('accordion');
  });
});

describe('accordion editor view', () => {
  const renderEditor = (value: object[]) => {
    const editor = createEditor(value);
    const utils = render(
      <Plate editor={editor}>
        <PlateContent />
      </Plate>,
    );
    return { editor, ...utils };
  };

  it('opens and closes a panel from its chevron', () => {
    const { container } = renderEditor([
      accordion(panel('a', 'Opening hours', p('One'), p('Two'))),
    ]);

    const chevron = screen.getByRole('button', {
      name: 'Collapse Opening hours',
    });
    expect(chevron).toHaveAttribute('aria-expanded', 'true');
    const content = container.querySelector('.block-accordion__content');
    expect(chevron).toHaveAttribute('aria-controls', content!.id);
    expect(content).not.toHaveAttribute('hidden');

    fireEvent.click(chevron);

    const expand = screen.getByRole('button', { name: 'Expand Opening hours' });
    expect(expand).toHaveAttribute('aria-expanded', 'false');
    // Find-in-page can still reveal a closed panel.
    expect(content).toHaveAttribute('hidden', 'until-found');
    expect(screen.getByText('2 blocks')).toBeInTheDocument();
  });

  it('shows a placeholder and a label for an untitled panel', () => {
    renderEditor([accordion(panel('a', ''))]);

    expect(screen.getByText('Untitled panel')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Collapse untitled panel' }),
    ).toBeInTheDocument();
  });

  it('keeps the title of a panel after the panel before it is removed', async () => {
    const { editor } = renderEditor([
      accordion(panel('a', 'A'), panel('b', 'B')),
    ]);

    await act(async () => editor.tf.removeNodes({ at: [0, 0] }));

    expect(screen.getByRole('heading', { level: 3 })).toHaveTextContent('B');
    expect(screen.queryByText('Untitled panel')).toBeNull();
  });

  it('shows the panel controls while the selection is in the accordion', () => {
    const value = [accordion(panel('a', 'A'), panel('b', 'B')), p('After')];
    const outside = renderEditor(value);
    expect(screen.queryByRole('button', { name: 'Expand all' })).toBeNull();
    expect(
      screen.queryByRole('button', { name: 'Add a panel at the end' }),
    ).toBeNull();
    outside.unmount();

    const editor = createEditor(value);
    editor.tf.select(editor.api.start([0, 0, 0]));
    render(
      <Plate editor={editor}>
        <PlateContent />
      </Plate>,
    );

    expect(screen.getByRole('button', { name: 'Expand all' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Collapse all' })).toBeVisible();
    // Between two panels, the insert point is for the pointer only.
    expect(
      screen.getByRole('button', {
        name: 'Insert a panel between panels 1 and 2',
      }),
    ).toHaveAttribute('tabindex', '-1');

    fireEvent.click(
      screen.getByRole('button', { name: 'Add a panel at the end' }),
    );
    expect((editor.children[0] as any).children).toHaveLength(3);
    expect(editor.selection?.anchor.path).toEqual([0, 2, 0, 0]);

    fireEvent.click(screen.getByRole('button', { name: 'Collapse all' }));
    expect(isPanelOpen(editor, 'a')).toBe(false);
    expect(isPanelOpen(editor, 'b')).toBe(false);
  });

  it('inserts a panel between two panels', () => {
    const { editor } = renderEditor([
      accordion(panel('a', 'A'), panel('b', 'B')),
    ]);

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Insert a panel between panels 1 and 2',
      }),
    );
    expect(
      (editor.children[0] as any).children.map((item: any) =>
        editor.api.string([
          0,
          (editor.children[0] as any).children.indexOf(item),
          0,
        ]),
      ),
    ).toEqual(['A', '', 'B']);
  });

  it('shows the panel controls while the accordion is chosen', async () => {
    renderEditor([accordion(panel('a', 'A')), p('After')]);
    expect(
      screen.queryByRole('button', { name: 'Add a panel at the end' }),
    ).toBeNull();

    // A click on its label, without moving the caret into it.
    fireEvent.click(screen.getByRole('button', { name: 'Accordion settings' }));

    expect(
      await screen.findByRole('button', { name: 'Add a panel at the end' }),
    ).toBeVisible();
    expect(screen.getByRole('button', { name: 'Expand all' })).toBeVisible();
  });

  it('shows one block insert point at a time, the one under the pointer first', () => {
    const editor = createEditor([accordion(panel('a', 'A'), panel('b', 'B'))]);
    editor.tf.select(editor.api.start([0, 0, 1, 0]));
    const { container } = render(
      <Plate editor={editor}>
        <PlateContent />
      </Plate>,
    );
    const addToA = screen.getByRole('button', { name: 'Add a block to “A”' });
    const addToB = screen.getByRole('button', { name: 'Add a block to “B”' });
    const pointOf = (button: HTMLElement) =>
      button.closest('[data-accordion-insert]')!;
    // The panel with the selection shows its own, in blue.
    expect(pointOf(addToA)).toHaveAttribute('data-shown', 'always');
    expect(addToA.firstChild).toHaveClass('border-quanta-sapphire');
    expect(pointOf(addToB)).toHaveAttribute('data-shown', 'hover');

    // The pointer over the other panel wins, and shows its own in grey.
    const panels = container.querySelectorAll('.block-accordion__panel');
    fireEvent.mouseOver(panels[1]);
    expect(pointOf(addToA)).toHaveAttribute('data-shown', 'hover');
    expect(pointOf(addToB)).toHaveAttribute('data-shown', 'always');
    expect(addToB.firstChild).toHaveClass('border-quanta-pigeon');

    // And so does an insert point under the pointer.
    fireEvent.mouseOver(
      screen.getByRole('button', {
        name: 'Insert a panel between panels 1 and 2',
      }),
    );
    expect(pointOf(addToA)).toHaveAttribute('data-shown', 'hover');
    expect(pointOf(addToB)).toHaveAttribute('data-shown', 'hover');

    fireEvent.mouseLeave(panels[0].closest('[data-exclusive]')!);
    expect(pointOf(addToA)).toHaveAttribute('data-shown', 'always');
  });

  it('moves the caret out of the accordion on Tab from its edge controls', () => {
    const editor = createEditor([
      p('Before'),
      accordion(panel('a', 'A'), panel('b', 'B')),
      p('After'),
    ]);
    editor.tf.select(editor.api.start([1, 0, 0]));
    const { container } = render(
      <Plate editor={editor}>
        <PlateContent />
      </Plate>,
    );

    // Tab on any other control moves the focus as usual.
    expect(
      fireEvent.keyDown(screen.getByRole('button', { name: 'Collapse A' }), {
        key: 'Tab',
      }),
    ).toBe(true);
    expect(editor.selection?.anchor.path).toEqual([1, 0, 0, 0]);

    act(() => {
      fireEvent.keyDown(
        screen.getByRole('button', { name: 'Add a panel at the end' }),
        { key: 'Tab' },
      );
    });
    expect(editor.selection?.anchor).toEqual(editor.api.start([2]));

    const first = container.querySelector<HTMLElement>(
      '.slate-accordion button',
    )!;
    act(() => {
      fireEvent.keyDown(first, { key: 'Tab', shiftKey: true });
    });
    expect(editor.selection?.anchor).toEqual(editor.api.end([0]));
  });

  it('selects the accordion from a press on its frame', () => {
    const { container, editor } = renderEditor([accordion(panel('a', 'A'))]);

    fireEvent.mouseDown(
      container.querySelector('.slate-accordion > .block-inner-container')!,
    );

    expect(getSettingsTarget(editor)).toEqual({
      type: 'accordion',
      id: 'acc',
    });
  });

  it('renders panel titles as headings', () => {
    renderEditor([accordion(panel('a', 'Contact'))]);

    expect(screen.getByRole('heading', { level: 3 })).toHaveTextContent(
      'Contact',
    );
  });
});
