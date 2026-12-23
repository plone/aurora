import * as React from 'react';

import type { PlateEditor } from 'platejs/react';

import { SlashPlugin } from '@platejs/slash-command/react';
import { ElementApi, KEYS, type Path } from 'platejs';

import {
  getAvailableInnerBlocks,
  getBlockContainers,
  isTextBlockId,
} from '../components/editor/plugins/containers';
import { useTranslation } from '../components/editor/plugins/i18n';
import {
  getSlashItemBlockId,
  resolveSlashMenuGroups,
  type SlashMenuConfig,
  type SlashMenuContainer,
} from '../components/editor/plugins/slash-menu';
import { TITLE_BLOCK_TYPE } from '../components/editor/plugins/title';

/**
 * The blocks to choose from at the block at `path`, for the slash menu and
 * the insert points. Inside a container, such as an accordion panel, only
 * what the container can hold.
 *
 * With `inText`, as in the slash menu, the block goes into text: in a container
 * with `singleBlock`, only text blocks are offered then. Otherwise, such a
 * container offers its Plone blocks and one text block.
 */
export function useBlockMenu(
  editor: PlateEditor,
  path: Path,
  { inText = false }: { inText?: boolean } = {},
) {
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

  const singleBlock = !!closest?.spec.singleBlock;
  const groups = React.useMemo(() => {
    const all = resolveSlashMenuGroups(editor, menuConfig, {
      container,
      hasTitleBlock,
      t,
    });
    if (!singleBlock) return all;
    return all
      .map((group) => ({
        ...group,
        items: group.items.filter(({ value }) => {
          const isText = isTextBlockId(editor, getSlashItemBlockId(value));
          return inText ? isText : !isText || value === KEYS.p;
        }),
      }))
      .filter((group) => group.items.length > 0);
  }, [container, editor, hasTitleBlock, inText, menuConfig, singleBlock, t]);

  return {
    groups,
    /** Why the container doesn't offer itself, when it can't be nested. */
    nestingNote:
      closest && !closest.spec.nestable ? closest.spec.nestingNote?.(t) : '',
  };
}
