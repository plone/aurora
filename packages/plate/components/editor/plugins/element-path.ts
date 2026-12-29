import { NodeApi, type Path, type SlateEditor, type TElement } from 'platejs';

/**
 * The path of `element` in the document, given the path a renderer says it
 * has.
 *
 * The renderer's path costs nothing, where a lookup scans the document when
 * there is no DOM (the read-only rendering), which is too slow to do for
 * every element. But it can be wrong: the editor keeps the path of an element
 * that did not render again after another one was inserted before it, and a
 * renderer can show a copy of an element that is not in the document. So it
 * is only used when the document has this very element there, and the path
 * is looked up otherwise.
 */
export function getElementPath(
  editor: SlateEditor | undefined,
  element: TElement,
  path?: Path,
): Path | undefined {
  if (!editor) return undefined;
  try {
    if (path && NodeApi.get(editor, path) === element) return path;
    return editor.api.findPath(element);
  } catch {
    return undefined;
  }
}
