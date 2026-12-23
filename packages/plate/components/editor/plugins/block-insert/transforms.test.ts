import { createSlateEditor, type Value } from 'platejs';
import { describe, expect, it } from 'vitest';

import { BaseBasicBlocksKit } from '../basic-blocks-base-kit';
import {
  getInsertTarget,
  insertChosenBlock,
  isEmptyParagraph,
} from './transforms';

const p = (text: string) => ({ type: 'p', children: [{ text }] });

const createEditor = (value: Value) =>
  createSlateEditor({ plugins: BaseBasicBlocksKit, value });

const texts = (value: Value) =>
  value.map((node) => `${node.type}:${(node.children[0] as any).text}`);

describe('block insert transforms', () => {
  it('puts a block between two others, or at the end', () => {
    const editor = createEditor([p('First'), p('Second')]);

    expect(getInsertTarget(editor, [], 1)).toEqual({ at: [1], replace: false });
    expect(getInsertTarget(editor, [], 2)).toEqual({ at: [2], replace: false });
  });

  it('puts a block in the place of the empty line that is there', () => {
    const editor = createEditor([p('First'), p(''), p('Third')]);

    expect(getInsertTarget(editor, [], 1)).toEqual({ at: [1], replace: true });
    // After it, it stays.
    expect(getInsertTarget(editor, [], 2)).toEqual({ at: [2], replace: false });
  });

  it('puts a block at the end in the place of an empty last line', () => {
    const editor = createEditor([p('First'), p('')]);

    expect(getInsertTarget(editor, [], 2)).toEqual({ at: [1], replace: true });
  });

  it('inserts a block that replaces the line it starts from', () => {
    const editor = createEditor([p('First'), p('Second')]);

    insertChosenBlock(editor, { at: [1], replace: false }, () =>
      editor.tf.setNodes({ type: 'h2' }),
    );

    expect(texts(editor.children)).toEqual(['p:First', 'h2:', 'p:Second']);
    expect(editor.selection?.anchor.path).toEqual([1, 0]);
  });

  it('leaves no empty line above a block that goes after it', () => {
    const editor = createEditor([p('First'), p('Second')]);
    const insertAfter = () =>
      editor.tf.insertNodes(
        { type: 'h2', children: [{ text: 'New' }] },
        { at: [2], select: true },
      );

    insertChosenBlock(editor, { at: [1], replace: false }, insertAfter);

    expect(texts(editor.children)).toEqual(['p:First', 'h2:New', 'p:Second']);
  });

  it('is a single undo step', () => {
    const editor = createEditor([p('First'), p('Second')]);

    insertChosenBlock(editor, { at: [1], replace: false }, () =>
      editor.tf.setNodes({ type: 'h2' }),
    );
    editor.tf.undo();

    expect(texts(editor.children)).toEqual(['p:First', 'p:Second']);
  });

  it('tells an empty paragraph from other blocks', () => {
    const editor = createEditor([p('')]);

    expect(isEmptyParagraph(editor, p(''))).toBe(true);
    expect(isEmptyParagraph(editor, p('Text'))).toBe(false);
    // An inline element, such as a mention, has no text of its own.
    expect(
      isEmptyParagraph(editor, {
        type: 'p',
        children: [
          { text: '' },
          { type: 'mention', children: [{ text: '' }] },
          { text: '' },
        ],
      }),
    ).toBe(false);
    expect(isEmptyParagraph(editor, { ...p(''), listStyleType: 'disc' })).toBe(
      false,
    );
    expect(
      isEmptyParagraph(editor, { type: 'h2', children: [{ text: '' }] }),
    ).toBe(false);
  });
});
