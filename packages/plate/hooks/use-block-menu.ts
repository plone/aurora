import * as React from 'react';

import type { PlateEditor } from 'platejs/react';

import { SlashPlugin } from '@platejs/slash-command/react';
import { ElementApi, type Path } from 'platejs';

import {
  getAvailableInnerBlocks,
  getBlockContainers,
} from '../components/editor/plugins/containers';
import { useTranslation } from '../components/editor/plugins/i18n';
import {
  resolveSlashMenuGroups,
  type SlashMenuConfig,
  type SlashMenuContainer,
} from '../components/editor/plugins/slash-menu';
import { TITLE_BLOCK_TYPE } from '../components/editor/plugins/title';

/**
 * The blocks to choose from at the block at `path`, for the slash menu and
 * the insert points. Inside a container, such as an accordion panel, only
 * what the container can hold.
 */
export function useBlockMenu(editor: PlateEditor, path: Path) {
  const { t } = useTranslation();
  const menuConfig = (
    editor.getOptions(SlashPlugin as any) as
      { menu?: SlashMenuConfig } | undefined
  )?.menu;

  const hasTitleBlock = editor.children.some(
    (child) => ElementApi.isElement(child) && child.type === TITLE_BLOCK_TYPE,
  );

  const containers = getBlockContainers(editor, path);
  const closest = containers[0];
  const containerKey = containers
    .map((entry) => `${entry.spec.type}@${entry.blocksParent[1].join('.')}`)
    .join('|');
  const container = React.useMemo<SlashMenuContainer | undefined>(
    () =>
      closest
        ? {
            type: closest.spec.type,
            availableBlocks: getAvailableInnerBlocks(
              editor,
              closest.spec,
              containers.slice(1),
            ),
          }
        : undefined,
    // The containers are read again when the menu moves to another one.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [editor, containerKey],
  );

  const groups = React.useMemo(
    () =>
      resolveSlashMenuGroups(editor, menuConfig, {
        container,
        hasTitleBlock,
        t,
      }),
    [container, editor, hasTitleBlock, menuConfig, t],
  );

  return {
    groups,
    /** Why the container doesn't offer itself, when it can't be nested. */
    nestingNote:
      closest && !closest.spec.nestable ? closest.spec.nestingNote?.(t) : '',
  };
}
