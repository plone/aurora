import { DndPlugin } from '@platejs/dnd';
import { useBlockSelected } from '@platejs/selection/react';
import { cva } from 'class-variance-authority';
import { type PlateElementProps, usePluginOption } from 'platejs/react';

export const blockSelectionVariants = cva(
  'pointer-events-none absolute inset-0 z-1 bg-brand/[.13] transition-opacity',
  {
    defaultVariants: {
      active: true,
    },
    variants: {
      active: {
        false: 'opacity-0',
        true: 'opacity-100',
      },
    },
  },
);

export function BlockSelection(props: PlateElementProps) {
  const isBlockSelected = useBlockSelected();

  if (
    !isBlockSelected ||
    props.plugin.key === 'tr' ||
    props.plugin.key === 'table'
  )
    return null;

  // Without drag and drop, no block is dragged. The option of a plugin that
  // the editor does not have must not be read: Plate would build the plugin
  // again every time a block renders.
  return props.editor.plugins[DndPlugin.key] ? (
    <DraggableBlockSelection />
  ) : (
    <BlockSelectionOverlay active />
  );
}

/** The selection of a block that fades while blocks are dragged. */
function DraggableBlockSelection() {
  const isDragging = usePluginOption(DndPlugin, 'isDragging');

  return <BlockSelectionOverlay active={!isDragging} />;
}

function BlockSelectionOverlay({ active }: { active: boolean }) {
  return (
    <div
      className={blockSelectionVariants({ active })}
      data-slot="block-selection"
    />
  );
}
