import * as React from 'react';
import { createPortal } from 'react-dom';
import {
  BlockSelectionPlugin,
  createPlatePlugin,
  ElementApi,
  getBlockConfig,
  getBlockLabel,
  getClosestPloneBlockEntry,
  getNodeSettings,
  useEditorRef,
  useEditorSelector,
} from '@plone/plate/components/editor';
import {
  BlockSettingsHeader,
  InnerBlockSettingsActions,
  NoBlockSettingsHint,
  useSettingsTarget,
} from '@plone/plate/components/ui/block-settings';
import {
  LAYOUT_AND_APPEARANCE_FIELDS,
  LayoutAndAppearance,
  getBlockSettingsSchema,
  getOfferedLayoutAndAppearance,
  getThemeContainer,
  withoutLayoutAndAppearance,
} from '@plone/plate/components/ui/layout-and-appearance';
import {
  BlockShortcuts,
  ShortcutsPill,
} from '@plone/plate/components/ui/block-shortcuts';
import { PathApi } from 'platejs';
import { isDeepEqual, PLONE_BLOCK_TYPE } from '@plone/helpers';
import type { BlockConfigBase } from '@plone/types';
import BlockSettingsForm from '../BlockSettingsForm';

/**
 * The block whose settings the sidebar shows: a Plone block, or a Plate.js
 * block at the top level of the page, such as a paragraph. Every block has
 * settings there: its own fields, then the Layout and Appearance sections (see `LayoutAndAppearance`).
 */
type SelectedBlock = {
  key: string;
  path: number[];
  node: any;
  data: Record<string, unknown>;
  /** The block's own settings form, if it has one. */
  schema?: BlockConfigBase['blockSchema'];
  settingsActions?: BlockConfigBase['settingsActions'];
  title: string;
  /**
   * The top-level block around it, which may be a container: its settings
   * show the container's theme and their place among its siblings.
   */
  topLevelNode: unknown;
};

const isPloneBlockElement = (node: unknown) =>
  ElementApi.isElement(node) && node.type === PLONE_BLOCK_TYPE;

const getPloneBlockFromBlockSelection = (
  editor: any,
): [any, number[]] | null => {
  const entries =
    editor
      .getApi(BlockSelectionPlugin)
      ?.blockSelection?.getNodes?.({ selectionFallback: true, sort: true }) ??
    [];

  for (let index = entries.length - 1; index >= 0; index -= 1) {
    const [node, path] = entries[index];
    if (isPloneBlockElement(node)) return [node, path];
  }

  return null;
};

const getPloneBlockFromActiveElement = (
  editor: any,
): [any, number[]] | null => {
  if (typeof document === 'undefined') return null;

  const activeElement = document.activeElement as HTMLElement | null;
  const blockElement = activeElement?.closest?.('[data-slate-node="element"]');
  if (!blockElement) return null;

  try {
    const node = editor.api.toSlateNode(blockElement);
    if (!isPloneBlockElement(node)) return null;
    const path = editor.api.findPath(node);
    return path ? [node, path] : null;
  } catch {
    return null;
  }
};

// The Plone block that holds the selection, which may be nested, in an
// accordion panel for example.
const getPloneBlockFromSelection = (editor: any): [any, number[]] | null => {
  if (!editor.selection) return null;
  const entry = getClosestPloneBlockEntry(editor);
  return entry && isPloneBlockElement(entry[0]) ? entry : null;
};

const toFormData = (node: any) => {
  const data = { ...node } as Record<string, unknown>;
  delete data.id;
  delete data.type;
  delete data.children;
  return data;
};

const hasFields = (schema: any) =>
  !!schema?.fieldsets?.some((fieldset: any) => fieldset.fields?.length > 0);

// Whether the form ends with a folding fieldset: every fieldset with fields
// after the first one folds (see `SchemaFieldsets`).
const endsWithFoldingFieldset = (schema: any) =>
  (schema?.fieldsets ?? []).filter((fieldset: any) => fieldset.fields?.length)
    .length > 1;

const getSelectedPloneBlock = (editor: any): SelectedBlock | null => {
  const entry =
    getPloneBlockFromBlockSelection(editor) ??
    getPloneBlockFromActiveElement(editor) ??
    getPloneBlockFromSelection(editor);
  if (!entry) return null;

  const [node, path] = entry;
  if (!isPloneBlockElement(node)) return null;

  const blockType = node['@type'];
  if (typeof blockType !== 'string') return null;

  // Inside a container, such as an accordion, the container's overrides
  // apply: some settings may not be offered there.
  const blockConfig = getBlockConfig(editor, blockType, { at: path });
  if (!blockConfig) return null;

  return {
    key: path.join('-'),
    path,
    node,
    data: { ...toFormData(node), '@type': blockType },
    schema: blockConfig.blockSchema,
    settingsActions: blockConfig.settingsActions,
    title:
      typeof blockConfig.title === 'string' ? blockConfig.title : blockType,
    topLevelNode: editor.children[path[0]],
  };
};

// A Plate.js block at the top level of the page, such as a paragraph,
// chosen with the block selection or holding the caret. A block with a form
// of its own, such as a grid, shows it instead (see `BlockSettingsHost`).
const getSelectedPlateBlock = (editor: any): SelectedBlock | null => {
  const selected =
    editor.getApi(BlockSelectionPlugin)?.blockSelection?.getNodes?.({
      sort: true,
    }) ?? [];
  const entry =
    selected.length === 1
      ? selected[0]
      : editor.selection
        ? editor.api.block({ highest: true })
        : undefined;
  if (!entry) return null;

  const [node, path] = entry;
  if (
    !ElementApi.isElement(node) ||
    node.type === PLONE_BLOCK_TYPE ||
    path.length !== 1 ||
    getNodeSettings(editor, node.type)?.component
  ) {
    return null;
  }

  const schema = getBlockSettingsSchema(editor, node, path);
  return {
    key: `${path.join('-')}:${node.type}`,
    path,
    node,
    data: toFormData(node),
    schema:
      schema && hasFields(withoutLayoutAndAppearance(schema as any))
        ? (schema as unknown as BlockConfigBase['blockSchema'])
        : undefined,
    title: getBlockLabel(editor, node),
    topLevelNode: node,
  };
};

const getSelectedBlock = (editor: any): SelectedBlock | null =>
  getSelectedPloneBlock(editor) ?? getSelectedPlateBlock(editor);

// As when a page opens, before a click in the editor.
const isNothingSelected = (editor: any) =>
  !editor.selection &&
  !editor.getApi(BlockSelectionPlugin)?.blockSelection?.getNodes?.()?.length;

// The selector runs on every change of the editor, and returns a new object
// each time. Moving the caret inside a block changes nothing in its settings,
// so they don't render again.
const isSameSelectedBlock = (
  a: SelectedBlock | null,
  b: SelectedBlock | null,
) =>
  a === b ||
  (!!a &&
    !!b &&
    a.node === b.node &&
    a.topLevelNode === b.topLevelNode &&
    a.title === b.title &&
    PathApi.equals(a.path, b.path));

// The block's own settings: its Layout and Appearance fields, such as its
// width or its Theme, are in the sections after them (see `LayoutAndAppearance`).
const resolveSchema = (
  schema: BlockConfigBase['blockSchema'],
  args: Record<string, unknown>,
) => {
  const resolved =
    typeof schema === 'function' ? (schema as any)(args) : schema;
  return resolved?.fieldsets ? withoutLayoutAndAppearance(resolved) : resolved;
};

export function SidebarAfterEditable() {
  const editor = useEditorRef();
  const selectedBlock = useEditorSelector(getSelectedBlock, [], {
    equalityFn: isSameSelectedBlock,
  });
  const nothingSelected = useEditorSelector(isNothingSelected, []);
  // A portal into the sidebar while the page hydrates would not match the
  // server's HTML. With nothing selected, the first render is that one.
  const [mounted, setMounted] = React.useState(false);
  React.useEffect(() => setMounted(true), []);
  // A chosen level's settings, such as an accordion's, take the sidebar.
  const settingsTarget = useSettingsTarget();

  const onFormDataChange = React.useCallback(
    (next: Record<string, unknown>) => {
      if (!selectedBlock) return;
      const patch = { ...next };
      delete patch.id;
      delete patch.type;
      delete patch.children;
      // The Layout and Appearance fields have their own controls, but another
      // field may change them, with `onChangeSideEffects`. Only a changed one is
      // written.
      for (const field of LAYOUT_AND_APPEARANCE_FIELDS) {
        if (isDeepEqual(patch[field], selectedBlock.data[field])) {
          delete patch[field];
        }
      }
      editor.tf.setNodes(patch as any, { at: selectedBlock.path });
    },
    [editor, selectedBlock],
  );

  const schema = React.useMemo(() => {
    if (!selectedBlock?.schema) return undefined;
    const { schema: blockSchema } = selectedBlock;
    return (args: Record<string, unknown>) => resolveSchema(blockSchema, args);
  }, [selectedBlock]);

  const sidebar =
    typeof document === 'undefined' ? null : document.getElementById('sidebar');

  if (!sidebar) return null;
  if (settingsTarget) return null;
  if (!selectedBlock) {
    return mounted && nothingSelected
      ? createPortal(<ShortcutsPill />, sidebar)
      : null;
  }

  const { node, path } = selectedBlock;
  const SettingsActions = selectedBlock.settingsActions;
  const resolved = schema?.({ formData: selectedBlock.data }) as
    { description?: string; fieldsets?: unknown[] } | undefined;
  const note = resolved?.description;
  const properties =
    !!getThemeContainer(editor as any, path) ||
    getOfferedLayoutAndAppearance(editor as any, node, path).length > 0;

  return createPortal(
    <>
      <BlockSettingsHeader
        path={selectedBlock.path}
        blockLabel={selectedBlock.title}
        note={note}
      />
      {/* A block with a schema always has its form, even without fields
          for now, such as an image without a source. */}
      {resolved && (
        <BlockSettingsForm
          key={selectedBlock.key}
          schema={schema as unknown as BlockConfigBase['blockSchema']}
          formData={selectedBlock.data}
          onFormDataChange={onFormDataChange}
        />
      )}
      {properties && (
        <LayoutAndAppearance
          node={node}
          path={path}
          // Below the block's own fields, as far as its first folding
          // fieldset would be; a folding fieldset ends with no space.
          className={
            hasFields(resolved) && !endsWithFoldingFieldset(resolved)
              ? 'mt-6'
              : undefined
          }
        />
      )}
      {!hasFields(resolved) && !properties && <NoBlockSettingsHint />}
      {SettingsActions ? (
        <React.Suspense fallback={null}>
          <SettingsActions
            key={`actions-${selectedBlock.key}`}
            data={selectedBlock.data as any}
            onChangeBlock={onFormDataChange}
          />
        </React.Suspense>
      ) : null}
      <InnerBlockSettingsActions path={selectedBlock.path} />
      <BlockShortcuts node={node} />
    </>,
    sidebar,
  );
}

export const SidebarPlugin = createPlatePlugin({
  key: 'cmsui-sidebar',
  render: {
    afterEditable: SidebarAfterEditable,
  },
});
