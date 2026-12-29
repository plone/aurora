import { describe, expect, it, vi } from 'vitest';
import type { TElement } from 'platejs';
import { createPlateEditor } from 'platejs/react';

import { getElementPath } from './element-path';

const p = (text: string) => ({ type: 'p', children: [{ text }] });

const createEditor = () =>
  createPlateEditor({
    value: [p('one'), { type: 'blockquote', children: [p('two')] }, p('three')],
  });

describe('getElementPath', () => {
  it('takes the path of the renderer when the element is there', () => {
    const editor = createEditor();
    const findPath = vi.spyOn(editor.api, 'findPath');
    const inner = (editor.children[1] as TElement).children[0] as TElement;
    expect(getElementPath(editor, inner, [1, 0])).toEqual([1, 0]);
    expect(findPath).not.toHaveBeenCalled();
  });

  it('looks the path up without one', () => {
    const editor = createEditor();
    expect(getElementPath(editor, editor.children[2] as TElement)).toEqual([2]);
  });

  it('looks the path up when a block was inserted before the element', () => {
    const editor = createEditor();
    const quote = editor.children[1] as TElement;
    const inner = quote.children[0] as TElement;
    editor.tf.insertNodes(p('new'), { at: [0] });
    // The paths a component that did not render again still has.
    expect(getElementPath(editor, quote, [1])).toEqual([2]);
    expect(getElementPath(editor, inner, [1, 0])).toEqual([2, 0]);
  });

  it('looks the path up when a block before the element was removed', () => {
    const editor = createEditor();
    const last = editor.children[2] as TElement;
    editor.tf.removeNodes({ at: [0] });
    expect(getElementPath(editor, last, [2])).toEqual([1]);
  });

  it('has no path for an element that is not in the document', () => {
    const editor = createEditor();
    const copy = { ...(editor.children[0] as TElement) };
    expect(getElementPath(editor, copy, [0])).toBeUndefined();
    expect(getElementPath(undefined, copy, [0])).toBeUndefined();
  });
});
