import { PathApi, type Path, type SlateEditor } from 'platejs';

const DURATION = 220;
const EASING = 'cubic-bezier(0.2, 0, 0, 1)';

/**
 * The blocks an insertion at `at` can move: its siblings, and those of each
 * block around them, as the blocks of the page below a grid.
 */
const getMovableNodes = (editor: SlateEditor, at: Path) => {
  const root = editor.api.toDOMNode(editor);
  const neighbour =
    editor.api.node(at)?.[0] ??
    (PathApi.hasPrevious(at) && editor.api.node(PathApi.previous(at)!)?.[0]);
  const start = neighbour && editor.api.toDOMNode(neighbour as any);
  if (!root || !start) return undefined;

  const container = start.parentElement;
  const collect = () => {
    const nodes: HTMLElement[] = [];
    let node = container;
    while (node && root.contains(node)) {
      nodes.push(...(node.children as Iterable<Element> as HTMLElement[]));
      node = node.parentElement;
    }
    return nodes;
  };
  return { root, collect };
};

/**
 * Measures the blocks before an insertion, and returns what animates it once
 * it's rendered: the room for the block opens where the insert point was, as
 * the ones below move down, and the block fades in.
 */
export const prepareInsertAnimation = (editor: SlateEditor, at: Path) => {
  const movable = getMovableNodes(editor, at);
  if (
    !movable ||
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  ) {
    return () => {};
  }
  const { root, collect } = movable;
  // From the top of the editor, so scrolling meanwhile doesn't count.
  const topOf = (node: HTMLElement) =>
    node.getBoundingClientRect().top - root.getBoundingClientRect().top;
  const before = new Map(collect().map((node) => [node, topOf(node)]));

  return () => {
    // All are measured before any moves.
    const nodes = collect().map((node) => {
      const top = before.get(node);
      return { node, shift: top === undefined ? undefined : top - topOf(node) };
    });
    for (const { node, shift } of nodes) {
      if (shift === undefined) {
        node.animate?.([{ opacity: 0, transform: 'translateY(-0.5rem)' }, {}], {
          duration: DURATION,
          easing: EASING,
        });
      } else if (Math.abs(shift) >= 1) {
        node.animate?.([{ transform: `translateY(${shift}px)` }, {}], {
          duration: DURATION,
          easing: EASING,
        });
      }
    }
  };
};
