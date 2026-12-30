import { useMemo, type ReactNode } from 'react';
import type { TElement, Value } from 'platejs';
import { PlateController } from 'platejs/react';
import type { PlateConfig } from '../../types';
import { PlateRenderer } from '../editor';
import {
  hasChanges,
  sideOf,
  type DiffNode,
  type DiffSide,
} from './compute-diff';
import { DiffContext, DiffPlugin, type DescribeDiff } from './diff-plugin';

export {
  diffText,
  diffValues,
  hasChanges,
  type DiffNode,
  type DiffOperation,
  type DiffPart,
} from './compute-diff';
export type { DescribeDiff, DiffDescription } from './diff-plugin';

export type PlateDiffProps = {
  /** What `diffValues` returns. Use another `key` for another value. */
  value: DiffNode<TElement>[];
  /** The renderer's configuration, also passed to `diffValues`. */
  editorConfig: PlateConfig;
  /** Both versions in one document, or side by side. */
  view: 'unified' | 'split';
  /** The names of the changes, in the language of the app. */
  describe: DescribeDiff;
  /** The names of the versions in the split view. */
  sideLabels: Record<DiffSide, ReactNode>;
  /** In the place of a block that a version doesn't have. */
  emptyLabel: ReactNode;
};

/** The unchanged blocks together, and each block with changes on its own. */
function toRows(value: DiffNode<TElement>[]) {
  const rows: { changed: boolean; nodes: DiffNode<TElement>[] }[] = [];
  for (const node of value) {
    const changed = hasChanges(node);
    const last = rows[rows.length - 1];
    if (last && !changed && !last.changed) last.nodes.push(node);
    else rows.push({ changed, nodes: [node] });
  }
  return rows;
}

/** A Plate document with what changed between two versions of it. */
export function PlateDiff({
  value,
  editorConfig,
  view,
  describe,
  sideLabels,
  emptyLabel,
}: PlateDiffProps) {
  const config = useMemo(
    () => ({
      ...editorConfig,
      plugins: [...(editorConfig.plugins ?? []), DiffPlugin],
    }),
    [editorConfig],
  );
  const rows = useMemo(() => toRows(value), [value]);
  const render = (nodes: TElement[], side?: DiffSide) => (
    <DiffContext.Provider value={{ describe, side }}>
      <div
        className={`
          content-area
          [--block-theme-spacing:var(--block-spacing)]
          [--gutter:0px]
          [&_.block-inner-container]:max-w-none!
        `}
      >
        <PlateRenderer editorConfig={config} value={nodes as Value} />
      </div>
    </DiffContext.Provider>
  );

  return (
    <PlateController>
      {view === 'unified' ? (
        <div key="unified">{render(value)}</div>
      ) : (
        <div key="split" className="flex flex-col">
          {rows.map(({ changed, nodes }, index) => (
            <div
              key={index}
              className={`
                grid gap-x-8
                md:grid-cols-2
              `}
            >
              {(['base', 'compare'] as const).map((side) => {
                const own = nodes.flatMap((node) => sideOf(node, side) ?? []);
                // One below the other on a phone, where what didn't change
                // shows only once.
                return (
                  <div
                    key={side}
                    className={
                      !changed && side === 'base'
                        ? `
                          hidden min-w-0
                          md:block
                        `
                        : 'min-w-0'
                    }
                  >
                    {changed && (
                      <p
                        className={`
                          m-0 mb-1 text-xs text-quanta-pigeon
                          md:sr-only
                        `}
                      >
                        {sideLabels[side]}
                      </p>
                    )}
                    {own.length > 0 ? (
                      render(own, side)
                    ) : (
                      <p
                        className={`
                          mb-5 rounded-sm border border-dashed border-quanta-silver px-3 py-4
                          text-center text-xs text-quanta-iron
                        `}
                      >
                        {emptyLabel}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      )}
    </PlateController>
  );
}
