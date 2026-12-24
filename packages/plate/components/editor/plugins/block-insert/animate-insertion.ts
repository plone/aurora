import { PathApi, type Path, type SlateEditor } from 'platejs';

const DURATION = 220;
const EASING = 'cubic-bezier(0.2, 0, 0, 1)';
/** How long a new block can take to get its content, such as a lazy one. */
const SETTLE_TIME = 1500;

/** The insert point at the end of the page: it's near the editor, not in it. */
const getEndPoint = (root: HTMLElement) => {
  for (let node = root.parentElement; node; node = node.parentElement) {
    const end = node.querySelector<HTMLElement>('[data-block-insert="end"]');
    if (end) return end;
  }
  return null;
};

/**
 * Finds the nodes that an insertion at `at` can move: the siblings of the new
 * block, those of each block around them, as the blocks of the page below a
 * grid, and the insert point at the end of the page.
 */
const createCollector = (editor: SlateEditor, at: Path) => {
  const root = editor.api.toDOMNode(editor);
  const neighbour =
    editor.api.node(at)?.[0] ??
    (PathApi.hasPrevious(at) && editor.api.node(PathApi.previous(at)!)?.[0]);
  const container =
    neighbour && editor.api.toDOMNode(neighbour as any)?.parentElement;
  if (!root || !container) return undefined;

  const collect = () => {
    const nodes: HTMLElement[] = [];
    let node: HTMLElement | null = container;
    while (node && root.contains(node)) {
      nodes.push(...([...node.children] as HTMLElement[]));
      node = node.parentElement;
    }
    const end = getEndPoint(root);
    if (end) nodes.push(end);
    return nodes;
  };
  return { root, collect };
};

/**
 * Measures the blocks before an insertion, and returns what animates it once
 * it's rendered: the blocks below move down to make room, and the new one
 * fades in. If it grows right after, as its content loads, they move again
 * from where they are.
 */
export const prepareInsertAnimation = (editor: SlateEditor, at: Path) => {
  const collector = createCollector(editor, at);
  if (
    !collector ||
    typeof ResizeObserver === 'undefined' ||
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  ) {
    return () => {};
  }
  const { root, collect } = collector;
  // From the top of the editor, so scrolling meanwhile doesn't count.
  const measure = () => {
    const origin = root.getBoundingClientRect().top;
    return new Map(
      collect().map((node) => [
        node,
        node.getBoundingClientRect().top - origin,
      ]),
    );
  };
  const moves = new Map<HTMLElement, Animation>();
  let tops = measure();

  /** Moves the blocks from where they're seen to where they are now. */
  const move = () => {
    const seen = new Map(
      [...tops].map(([node, top]) => {
        const running = moves.get(node)?.playState === 'running';
        const offset = running
          ? new DOMMatrix(getComputedStyle(node).transform).m42
          : 0;
        return [node, top + offset];
      }),
    );
    moves.forEach((animation) => animation.cancel());
    moves.clear();
    tops = measure();
    for (const [node, top] of tops) {
      const shift = (seen.get(node) ?? top) - top;
      if (Math.abs(shift) < 1) continue;
      moves.set(
        node,
        node.animate([{ transform: `translateY(${shift}px)` }, {}], {
          duration: DURATION,
          easing: EASING,
        }),
      );
    }
  };

  return () => {
    const before = tops;
    move();
    const added = [...tops.keys()].filter((node) => !before.has(node));
    for (const node of added) {
      node.animate([{ opacity: 0 }, {}], {
        duration: DURATION,
        easing: EASING,
      });
    }

    const heights = new Map(added.map((node) => [node, node.offsetHeight]));
    const observer = new ResizeObserver(() => {
      if (added.every((node) => node.offsetHeight === heights.get(node))) {
        return;
      }
      added.forEach((node) => heights.set(node, node.offsetHeight));
      move();
    });
    added.forEach((node) => observer.observe(node));
    setTimeout(() => observer.disconnect(), SETTLE_TIME);
  };
};
