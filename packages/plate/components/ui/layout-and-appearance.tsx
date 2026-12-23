import * as React from 'react';

import {
  getStyleFieldsFromSchema,
  getStyleFieldValue,
  PLONE_BLOCK_TYPE,
  setByPath,
} from '@plone/helpers';
import type { BlockConfigBase, JSONSchema } from '@plone/types';
import { PathApi, type Path, type SlateEditor, type TElement } from 'platejs';
import { useEditorRef } from 'platejs/react';

import {
  AlignPicker,
  SizePicker,
  WidthPicker,
  type AlignPickerProps,
  type SizePickerProps,
} from '@plone/quanta';

import {
  LAYOUT_AND_APPEARANCE_FIELDS,
  LAYOUT_AND_APPEARANCE_SECTIONS,
  getDefaultBlockTheme,
  isLayoutOrAppearanceField,
  resolveBlockTheme,
  THEME_FIELD,
} from '../editor/plugins/block-themes';

export {
  LAYOUT_AND_APPEARANCE_FIELDS,
  withoutLayoutAndAppearance,
} from '../editor/plugins/block-themes';
import {
  getSettingsLevels,
  selectSettingsLevel,
} from '../editor/plugins/block-settings';
import {
  getBlockConfig,
  getBlockContainer,
} from '../editor/plugins/containers';
import type { BlockSettingsSchema } from '../editor/plugins/containers/types';
import { useTranslation } from '../editor/plugins/i18n';
import { cn } from '../../lib/utils';
import {
  getClearedStyleField,
  getNativeBlockSchema,
} from '../editor/plugins/style-fields-plugin';
import {
  BlockThemePicker,
  BlockThemePreview,
  BlockThemeSwatch,
  MissingBlockTheme,
  offersNativeBlockTheme,
} from './block-theme-picker';
import { SettingsSection } from './settings-controls';

/*
 * The Layout and Appearance fields: the fields every block may have, such as its Theme,
 * whatever its own settings are. The hosts render them after the block's own
 * settings, the same for Plone blocks, Plate.js blocks and containers. A
 * block inside a container shows the theme it takes from the container.
 */

const resolveSchema = (
  schema: BlockConfigBase['blockSchema'],
  node: TElement,
): BlockSettingsSchema | undefined =>
  (typeof schema === 'function'
    ? (schema as (args: Record<string, unknown>) => unknown)({
        formData: node,
        data: node,
      })
    : schema) as BlockSettingsSchema | undefined;

/**
 * The settings schema of a block, as it applies at a path: a Plone block's
 * `blockSchema`, or a Plate.js block's native schema, with the block
 * properties it offers there.
 */
export const getBlockSettingsSchema = (
  editor: SlateEditor,
  node: TElement,
  path: Path,
): BlockSettingsSchema | undefined => {
  if (node.type === PLONE_BLOCK_TYPE) {
    const blockType = (node as TElement & { '@type'?: unknown })['@type'];
    if (typeof blockType !== 'string') return undefined;
    const schema = getBlockConfig(editor, blockType, { at: path })?.blockSchema;
    return schema ? resolveSchema(schema, node) : undefined;
  }
  const schema = getNativeBlockSchema(editor, node, path);
  return schema ? resolveSchema(schema, node) : undefined;
};

/** The Layout and Appearance fields a block offers at a path. */
export const getOfferedLayoutAndAppearance = (
  editor: SlateEditor,
  node: TElement,
  path: Path,
): string[] => {
  const schema = getBlockSettingsSchema(editor, node, path);
  return LAYOUT_AND_APPEARANCE_FIELDS.filter((field) =>
    isLayoutOrAppearanceField(schema, field),
  );
};

/**
 * The container whose theme a block takes: the one whose blocks parent
 * holds it, when that container offers a Theme.
 */
export const getThemeContainer = (
  editor: SlateEditor,
  path: Path,
): [TElement, Path] | undefined => {
  if (path.length < 2) return undefined;
  let entry;
  try {
    entry = getBlockContainer(editor, path);
  } catch {
    return undefined;
  }
  if (!entry || !PathApi.equals(entry.blocksParent[1], PathApi.parent(path))) {
    return undefined;
  }
  const [container, containerPath] = entry.container;
  return offersNativeBlockTheme(editor, container, containerPath)
    ? [container, containerPath]
    : undefined;
};

type FieldDefinition = {
  title?: string;
  description?: string;
  default?: unknown;
  /** Makes the control show this value, whatever the block stores. */
  value?: unknown;
  isDisabled?: boolean;
  readonly?: boolean;
  actions?: string[];
  actionsInfoMap?:
    AlignPickerProps['actionsInfoMap'] | SizePickerProps['actionsInfoMap'];
  onChangeSideEffects?: (
    value: unknown,
    nextData: Record<string, unknown>,
  ) => Record<string, unknown> | undefined;
};

const getField = (
  schema: BlockSettingsSchema | undefined,
  fieldName: string,
) => ({
  definition: (schema?.properties?.[fieldName] ?? {}) as FieldDefinition,
  config: getStyleFieldsFromSchema(schema as JSONSchema | undefined)[fieldName],
});

/**
 * The value a block has for a Layout or Appearance field, read as the style
 * fields do: a Volto block may store it in `styles`.
 */
const getFieldValue = (
  schema: BlockSettingsSchema | undefined,
  node: TElement,
  fieldName: string,
) => getStyleFieldValue(node, fieldName, getField(schema, fieldName).config);

/** The theme a block stores, if any. */
export const getStoredBlockTheme = (
  editor: SlateEditor,
  node: TElement,
  path: Path,
) =>
  getFieldValue(getBlockSettingsSchema(editor, node, path), node, THEME_FIELD);

/** The block's data, as its settings form has it. */
const toBlockData = (node: TElement): Record<string, unknown> => {
  const data: Record<string, unknown> = { ...node };
  delete data.id;
  delete data.type;
  delete data.children;
  return data;
};

/**
 * Changes a Layout or Appearance field of a block, where the block stores it,
 * or removes it without a value. The side effects the field declares on other
 * fields (`onChangeSideEffects`) are written in the same change, as in the
 * block's settings form.
 */
const setBlockField = (
  editor: SlateEditor,
  node: TElement,
  path: Path,
  fieldName: string,
  value?: string,
) => {
  const { definition, config } = getField(
    getBlockSettingsSchema(editor, node, path),
    fieldName,
  );
  const data = toBlockData(node);
  let next: Record<string, unknown>;
  if (value === undefined) {
    next = { ...data, ...getClearedStyleField(data, fieldName, config) };
  } else {
    const inStyles =
      !(fieldName in data) &&
      fieldName in ((data.styles as Record<string, unknown> | undefined) ?? {});
    next = setByPath(
      data,
      config?.path ?? (inStyles ? `styles.${fieldName}` : fieldName),
      value,
    );
  }

  const sideEffects = definition.onChangeSideEffects?.(
    value ?? definition.default,
    next,
  );
  for (const [key, patchValue] of Object.entries(sideEffects ?? {})) {
    next = setByPath(next, key, patchValue);
  }

  const patch = Object.fromEntries(
    Object.entries(next)
      .filter(
        ([key, nextValue]) =>
          !['id', 'type', 'children'].includes(key) && nextValue !== data[key],
      )
      .map(([key, nextValue]) => [key, nextValue ?? null]),
  );
  if (Object.keys(patch).length) editor.tf.setNodes(patch, { at: path });
};

/** Goes back to the default theme, by removing the stored one. */
const resetBlockTheme = (editor: SlateEditor, node: TElement, path: Path) =>
  setBlockField(editor, node, path, THEME_FIELD);

/**
 * Sets the theme an editor chose for a block. The default theme isn't stored,
 * so the block follows the site's default. A block whose own `theme` field
 * has another default stores it, or it would go back to that one.
 */
export const setBlockTheme = (
  editor: SlateEditor,
  node: TElement,
  path: Path,
  name: string,
) => {
  const { definition } = getField(
    getBlockSettingsSchema(editor, node, path),
    THEME_FIELD,
  );
  const isDefault =
    name === getDefaultBlockTheme() && (definition.default ?? name) === name;
  if (isDefault) resetBlockTheme(editor, node, path);
  else setBlockField(editor, node, path, THEME_FIELD, name);
};

/** The theme a block takes from its container, read-only. */
function InheritedBlockTheme({
  container,
  containerPath,
  path,
}: {
  container: TElement;
  containerPath: Path;
  path: Path;
}) {
  const editor = useEditorRef() as unknown as SlateEditor;
  const { t } = useTranslation();
  const { theme, missing } = resolveBlockTheme(
    getStoredBlockTheme(editor, container, containerPath),
  );
  const level = getSettingsLevels(editor, path).find(
    (item) => item.id === container.id,
  ) ?? {
    node: container,
    path: containerPath,
    label: '',
  };
  const [previewing, setPreviewing] = React.useState(false);
  const [anchor, setAnchor] = React.useState<HTMLElement | null>(null);
  if (!theme) return null;

  return (
    <div className="flex flex-col gap-2" data-block-theme-inherited="">
      <span className="text-xs font-medium text-quanta-pigeon">
        {t('plate.blockThemes.theme', { defaultValue: 'Theme' })}
      </span>
      {missing && <MissingBlockTheme name={missing} t={t} />}
      <div
        ref={setAnchor}
        onMouseEnter={() => setPreviewing(true)}
        onMouseLeave={() => setPreviewing(false)}
      >
        <p
          className={`
            flex items-center gap-2.5 rounded-lg border border-dashed border-quanta-dolphin
            bg-quanta-air/60 px-2.5 py-2 text-xs leading-tight text-quanta-iron
          `}
        >
          <BlockThemeSwatch theme={theme} className="size-7 text-[0.625rem]" />
          <span className="flex flex-col gap-0.5">
            <strong className="font-semibold text-quanta-denim">
              {theme.label}
            </strong>
            {level.label && (
              <>
                <span className="sr-only">, </span>
                <span className="text-quanta-pigeon">
                  {t('plate.blockThemes.inheritedFrom', {
                    defaultValue: 'from the {{container}}',
                    container: level.label,
                  })}
                </span>
              </>
            )}
          </span>
        </p>
        {previewing && (
          <BlockThemePreview theme={theme} anchor={anchor} t={t} />
        )}
      </div>
      {level.label && (
        <button
          type="button"
          className={`
            self-start rounded-sm text-xs text-quanta-sapphire underline-offset-2
            hover:underline
            focus-visible:ring-2 focus-visible:ring-quanta-sapphire focus-visible:outline-none
          `}
          onClick={() => selectSettingsLevel(editor, level.node, level.path)}
        >
          {t('plate.blockThemes.selectContainer', {
            defaultValue: 'Change it in the {{container}}',
            container: level.label,
          })}
          <span aria-hidden="true"> →</span>
        </button>
      )}
    </div>
  );
}

/** A Layout property: a width, an alignment or a size, with the Quanta pickers. */
function LayoutProperty({
  field,
  schema,
  node,
  path,
}: {
  field: string;
  schema: BlockSettingsSchema | undefined;
  node: TElement;
  path: Path;
}) {
  const editor = useEditorRef() as unknown as SlateEditor;
  const { t } = useTranslation();
  const { definition } = getField(schema, field);
  const value =
    definition.value ??
    getFieldValue(schema, node, field) ??
    definition.default;
  const props = {
    label:
      definition.title ??
      (field === 'align'
        ? t('plate.blockSettings.align', { defaultValue: 'Alignment' })
        : field === 'size'
          ? t('plate.blockSettings.size', { defaultValue: 'Size' })
          : t('plate.blockSettings.width', { defaultValue: 'Width' })),
    description: definition.description,
    value: typeof value === 'string' ? value : null,
    onChange: (next: string) => setBlockField(editor, node, path, field, next),
    isDisabled: definition.isDisabled,
    isReadOnly: definition.readonly,
    ...(definition.actions ? { actions: definition.actions } : {}),
  };
  if (field === 'size') {
    return (
      <SizePicker
        {...props}
        actionsInfoMap={
          definition.actionsInfoMap as SizePickerProps['actionsInfoMap']
        }
      />
    );
  }
  // The width and the alignment take the same options, with icons.
  const actionsInfoMap =
    definition.actionsInfoMap as AlignPickerProps['actionsInfoMap'];
  return field === 'align' ? (
    <AlignPicker {...props} actionsInfoMap={actionsInfoMap} />
  ) : (
    <WidthPicker {...props} actionsInfoMap={actionsInfoMap} />
  );
}

/**
 * The Layout and Appearance fields of a block, after its own settings, in sections that
 * are always open: Layout, with its width, alignment and size, and Appearance,
 * with its Theme, or the theme it takes from its container. Nothing when it
 * has none.
 */
export function LayoutAndAppearance({
  node,
  path,
  className,
}: {
  node: TElement;
  path: Path;
  className?: string;
}) {
  const editor = useEditorRef() as unknown as SlateEditor;
  const { t } = useTranslation();
  const schema = getBlockSettingsSchema(editor, node, path);
  const themeContainer = getThemeContainer(editor, path);
  const offered = LAYOUT_AND_APPEARANCE_FIELDS.filter((field) =>
    isLayoutOrAppearanceField(schema, field),
  );
  const layout = LAYOUT_AND_APPEARANCE_SECTIONS.layout.filter((field) =>
    offered.includes(field),
  );
  const theme = !themeContainer && offered.includes(THEME_FIELD);
  if (layout.length === 0 && !theme && !themeContainer) return null;

  return (
    <div
      data-layout-and-appearance=""
      className={cn('flex flex-col gap-4', className)}
    >
      {layout.length > 0 && (
        <SettingsSection
          title={t('plate.blockSettings.layout', { defaultValue: 'Layout' })}
          data-block-settings-section="layout"
        >
          {layout.map((field) => (
            <LayoutProperty
              key={field}
              field={field}
              schema={schema}
              node={node}
              path={path}
            />
          ))}
        </SettingsSection>
      )}
      {(theme || themeContainer) && (
        <SettingsSection
          title={t('plate.blockSettings.appearance', {
            defaultValue: 'Appearance',
          })}
          data-block-settings-section="appearance"
        >
          {themeContainer ? (
            <InheritedBlockTheme
              container={themeContainer[0]}
              containerPath={themeContainer[1]}
              path={path}
            />
          ) : (
            <BlockThemePicker
              label={t('plate.blockThemes.theme', { defaultValue: 'Theme' })}
              value={getFieldValue(schema, node, THEME_FIELD)}
              isDisabled={getField(schema, THEME_FIELD).definition.isDisabled}
              isReadOnly={getField(schema, THEME_FIELD).definition.readonly}
              onChange={(name) => setBlockTheme(editor, node, path, name)}
              onReset={() => resetBlockTheme(editor, node, path)}
              t={t}
            />
          )}
        </SettingsSection>
      )}
    </div>
  );
}
