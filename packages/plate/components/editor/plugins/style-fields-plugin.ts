import {
  applyStyleFieldDefaultsInData,
  composeSchema,
  getStyleFieldsFromBlockSchema,
  getStyleFieldDefinitionsFromRegistry,
  isDeepEqual,
  PLONE_BLOCK_TYPE,
  resolveStyleFields,
  setStyleFieldValue,
  type ResolveStyleDefinitions,
} from '@plone/helpers';
import config from '@plone/registry';
import type {
  BlockConfigBase,
  BlocksFormData,
  PlateBlockConfigBase,
  StyleDefinition,
} from '@plone/types';
import {
  createSlatePlugin,
  ElementApi,
  PathApi,
  type Path,
  type SetNodesOptions,
  type SlateEditor,
  type TElement,
} from 'platejs';
import { toPlatePlugin } from 'platejs/react';

import {
  emptySettingsSchema,
  offersBlockTheme,
  withBlockThemeDefinitions,
  withDefaultFieldset,
  withThemeField,
} from './block-themes';
import {
  completeSurfaceStyle,
  toSurfaceAttribute,
  warnOfCyclicThemeReferences,
} from './block-theme-surface';

import { getBlockConfig } from './containers/block-config';
import { enhanceInnerBlockSchema } from './containers/inner-block-schema';
import { getElementPath } from './element-path';
import { getBlockContainer } from './containers/registry';
import type { BlockSettingsSchema } from './containers/types';
import { getTranslation } from './i18n';

export const STYLE_FIELDS_KEY = 'styleFields';
const DEFAULT_BLOCK_WIDTH = 'default';
type StyleFieldConfig = {
  defaultValue?: string;
  values?: readonly string[];
  path?: string;
  storeDefault?: boolean;
};

type ValueElement = Record<string, unknown> & {
  type?: unknown;
  children?: unknown[];
};

// React only passes through `data-*` attributes whose suffix is lowercase, so
// camelCase field names (e.g. `blockWidth`) must be kebab-cased to avoid the
// "React does not recognize the prop" warning and end up as `data-style-block-width`.
const toKebabCase = (value: string) =>
  value.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);

const toStyleFieldDataAttributes = (values: Record<string, string>) =>
  Object.fromEntries(
    Object.entries(values).map(([fieldName, value]) => [
      `data-style-${toKebabCase(fieldName)}`,
      value,
    ]),
  );

const isRecord = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value);

/**
 * What a native Plate.js block declares in its plugin options for style
 * fields: its settings `schema`, whose fields marked `styleField: true` are
 * style fields, and its own definitions for them, by field name.
 */
export type NativeStyleFieldOptions = {
  /**
   * The settings schema, or a function that returns it. The function gets
   * `{ formData, options }`, with the plugin's options.
   */
  schema?: BlockConfigBase['blockSchema'];
  /**
   * The block's own definitions, by field name, or a function of the
   * plugin's options that returns them, so they can follow other options.
   */
  styleDefinitions?:
    | Record<string, readonly StyleDefinition[]>
    | ((
        options: Record<string, unknown>,
      ) => Record<string, readonly StyleDefinition[]>);
};

type EditorWithPlugins = Pick<SlateEditor, 'plugins'>;

const getNativeStyleFieldOptions = (
  editor: EditorWithPlugins | undefined,
  element: TElement,
): NativeStyleFieldOptions | undefined =>
  element.type === PLONE_BLOCK_TYPE
    ? undefined
    : (editor?.plugins?.[element.type]?.options as
        NativeStyleFieldOptions | undefined);

/**
 * The `schemaEnhancer` of a native block, from `config.blocks.plateBlocksConfig`,
 * which the editor and the published page share. Only with an editor: without
 * one, the block's own schema, which the enhancer changes, isn't known.
 */
const getNativeSchemaEnhancer = (
  editor: EditorWithPlugins | undefined,
  element: TElement,
): PlateBlockConfigBase['schemaEnhancer'] =>
  editor?.plugins && element.type !== PLONE_BLOCK_TYPE
    ? config.blocks?.plateBlocksConfig?.[element.type]?.schemaEnhancer
    : undefined;

/**
 * Resolves the definitions of a style field: the block's own
 * `styleDefinitions` first (a native block's plugin options, or a Plone
 * block's config), then the registry's `styleFieldDefinition`
 * utility of the same name.
 */
export const getStyleDefinitionResolver = (
  editor: EditorWithPlugins | undefined,
  element: TElement,
): ResolveStyleDefinitions => {
  // A Plone block declares its own definitions in its block config.
  const options =
    element.type === PLONE_BLOCK_TYPE
      ? (config.blocks?.blocksConfig?.[element['@type'] as string] as
          Pick<NativeStyleFieldOptions, 'styleDefinitions'> | undefined)
      : getNativeStyleFieldOptions(editor, element);
  const own =
    typeof options?.styleDefinitions === 'function'
      ? options.styleDefinitions(options as Record<string, unknown>)
      : options?.styleDefinitions;
  const fromRegistry = withBlockThemeDefinitions(
    getStyleFieldDefinitionsFromRegistry,
  );
  if (!own) return fromRegistry;
  return (fieldName, args) => own[fieldName] ?? fromRegistry(fieldName, args);
};

/** The data of the container a node is in, such as an accordion. */
const getContainerData = (
  editor: SlateEditor | undefined,
  path: Path | undefined,
): Record<string, unknown> | undefined => {
  if (!editor || !path || path.length < 2) return undefined;
  try {
    return getBlockContainer(editor, path)?.container[0] as
      Record<string, unknown> | undefined;
  } catch {
    return undefined;
  }
};

/**
 * Whether a Plate.js block is where a block theme applies: at the top level
 * of the page, or directly in the blocks parent of a container, such as a grid
 * column, whose rules decide. Not a block nested in another one, such as a
 * paragraph in a table cell.
 */
const isBlockThemePosition = (editor: SlateEditor, path: Path) => {
  if (path.length === 1) return true;
  try {
    const entry = getBlockContainer(editor, path);
    return (
      !!entry && PathApi.equals(entry.blocksParent[1], PathApi.parent(path))
    );
  } catch {
    return false;
  }
};

const resolveNativeSchema = (
  schema: NativeStyleFieldOptions['schema'],
  args: Record<string, unknown>,
  options: NativeStyleFieldOptions | undefined,
): BlockSettingsSchema =>
  (typeof schema === 'function'
    ? // A schema function also gets the plugin's options, so it can follow
      // them.
      (schema as (args: Record<string, unknown>) => unknown)({
        ...args,
        options,
      })
    : schema) as BlockSettingsSchema;

/**
 * The settings schema of a Plate.js block, as it applies at a path: its own
 * `schema` option, with the `schemaEnhancer` of its `plateBlocksConfig` entry,
 * the Theme field if it offers one, and, inside a container, the container's
 * rules. `undefined` for a block with none of the first three.
 */
export const getNativeBlockSchema = (
  editor: EditorWithPlugins | undefined,
  element: TElement,
  path?: Path,
): BlockConfigBase['blockSchema'] | undefined => {
  if (element.type === PLONE_BLOCK_TYPE) return undefined;
  const native = getNativeStyleFieldOptions(editor, element);
  const slateEditor = editor as SlateEditor | undefined;
  const themed =
    offersBlockTheme(element.type, 'plate') &&
    (!path || !slateEditor || isBlockThemePosition(slateEditor, path));
  const schemaEnhancer = getNativeSchemaEnhancer(editor, element);
  if (!native?.schema && !themed && !schemaEnhancer) return undefined;

  return ((args: Record<string, unknown>) => {
    let schema = native?.schema
      ? resolveNativeSchema(native.schema, args, native)
      : emptySettingsSchema();
    const t = slateEditor?.plugins ? getTranslation(slateEditor).t : undefined;
    if (schemaEnhancer) {
      schema = composeSchema(schemaEnhancer)({
        schema: withDefaultFieldset(schema),
        formData: (args?.formData ?? args?.data ?? element) as BlocksFormData,
        t,
      });
    }
    if (themed) schema = withThemeField(schema, { t });
    if (slateEditor?.api && path && path.length > 1) {
      schema = enhanceInnerBlockSchema(slateEditor, path, schema, element.type);
    }
    return schema;
  }) as BlockConfigBase['blockSchema'];
};

const getElementStyleFieldConfigs = (
  element?: TElement | null,
  editor?: EditorWithPlugins,
  path?: Path,
): Record<string, StyleFieldConfig> => {
  if (!element) return {};

  const nativeSchema = getNativeBlockSchema(editor, element, path);
  if (nativeSchema) {
    return getStyleFieldsFromBlockSchema(
      { blockSchema: nativeSchema },
      element as unknown as BlocksFormData,
    );
  }

  if (element.type === PLONE_BLOCK_TYPE) {
    const blockType = (element as TElement & { '@type'?: unknown })['@type'];

    if (typeof blockType !== 'string') return {};

    // The block's config has the Theme field and, inside a container, the
    // container's overrides, so a style field the container doesn't offer,
    // such as the Theme of a block in a grid, isn't rendered. Its stored
    // value is kept.
    const currentBlockConfig = getBlockConfig(
      editor as SlateEditor | undefined,
      blockType,
      { at: path },
    );
    const styleFields = getStyleFieldsFromBlockSchema(
      currentBlockConfig,
      element as unknown as BlocksFormData,
    );

    return {
      ...styleFields,
      blockWidth: styleFields.blockWidth ?? {
        defaultValue:
          currentBlockConfig?.defaultBlockWidth ?? DEFAULT_BLOCK_WIDTH,
      },
    };
  }

  return {};
};

const applyStyleFieldDefaultsToElement = <T extends TElement>(
  element: T,
  editor?: SlateEditor,
  path?: Path,
): T => {
  const fieldConfigs = getElementStyleFieldConfigs(element, editor, path);
  const nextElement = { ...element } as Record<string, unknown>;
  const nextStyles = nextElement['styles'];

  if (isRecord(nextStyles)) {
    nextElement['styles'] = { ...nextStyles };
  }

  applyStyleFieldDefaultsInData({
    data: nextElement,
    fieldConfigs,
    container: getContainerData(editor, path),
    resolveDefinitions: getStyleDefinitionResolver(editor, element),
  });

  return nextElement as T;
};

const withInsertedStyleFieldDefaults = (nodes: unknown): unknown => {
  if (Array.isArray(nodes)) {
    return nodes.map((node) => withInsertedStyleFieldDefaults(node));
  }

  if (!ElementApi.isElement(nodes)) {
    return nodes;
  }

  return applyStyleFieldDefaultsToElement(nodes);
};

/**
 * Applies the style field defaults to a top-level Plone block, or to a
 * native block with a settings schema, or an enhancer, at any depth. Block width only
 * applies at the top level.
 */
const normalizeStyleFields = (
  editor: SlateEditor,
  element: TElement,
  path: number[],
) => {
  const isTopLevelPloneBlock =
    path.length === 1 && element.type === PLONE_BLOCK_TYPE;
  const isNativeWithSchema =
    !!getNativeStyleFieldOptions(editor, element)?.schema ||
    !!getNativeSchemaEnhancer(editor, element);
  if (!isTopLevelPloneBlock && !isNativeWithSchema) return false;

  const nextElement = applyStyleFieldDefaultsToElement(
    element,
    editor,
    path,
  ) as Record<string, unknown>;
  if (path.length > 1) delete nextElement.blockWidth;
  const patch = Object.fromEntries(
    Object.entries(nextElement).filter(
      ([key, value]) =>
        key !== 'children' &&
        !isDeepEqual((element as Record<string, unknown>)[key], value),
    ),
  );

  if (!Object.keys(patch).length) return false;

  editor.tf.setNodes(patch, { at: path });

  return true;
};

const applyStyleFieldDefaultsInValue = (value: unknown[]) => {
  const applyDefaults = (node: unknown) => {
    if (!node || typeof node !== 'object') return;

    const element = node as ValueElement;
    if (typeof element.type !== 'string') return;

    if (isRecord(element.styles)) {
      element.styles = { ...element.styles };
    }

    applyStyleFieldDefaultsInData({
      data: element,
      fieldConfigs: getElementStyleFieldConfigs(element as TElement),
      container: undefined,
      resolveDefinitions: getStyleDefinitionResolver(
        undefined,
        element as TElement,
      ),
    });
  };

  value.forEach(applyDefaults);
  return value;
};

const buildStyleFieldPatch = (
  node: TElement,
  fieldName: string,
  value: string,
  fieldConfig?: StyleFieldConfig,
) => {
  const nextNode = { ...node } as TElement & Record<string, unknown>;

  if (isRecord(nextNode.styles)) {
    nextNode.styles = { ...nextNode.styles };
  }

  setStyleFieldValue(nextNode, fieldName, value, fieldConfig);

  if (
    typeof fieldConfig?.path === 'string' &&
    fieldConfig.path.startsWith('styles.')
  ) {
    return {
      styles: nextNode.styles,
    };
  }

  if (!(fieldName in node) && isRecord(node.styles)) {
    return {
      styles: nextNode.styles,
    };
  }

  return {
    [fieldName]: nextNode[fieldName],
  };
};

/**
 * The changes that remove a style field's value from a block, wherever it is:
 * at the field's `path`, at the top level, or in Volto's `styles`. `null`
 * removes a property with `setNodes`.
 */
export const getClearedStyleField = (
  node: Record<string, unknown>,
  fieldName: string,
  fieldConfig?: { path?: string },
): Record<string, unknown> => {
  const patch: Record<string, unknown> = {};
  const paths = [fieldName, `styles.${fieldName}`];
  if (fieldConfig?.path) paths.push(fieldConfig.path);

  for (const path of new Set(paths)) {
    const [root, ...rest] = path.split('.').filter(Boolean);
    if (!root) continue;
    const remove = (value: unknown, segments: string[]): unknown => {
      const [segment, ...others] = segments;
      if (!segment || !isRecord(value) || !(segment in value)) return value;
      const next = { ...value };
      if (others.length) next[segment] = remove(value[segment], others);
      else delete next[segment];
      return next;
    };
    const current = root in patch ? patch[root] : node[root];
    if (!rest.length) {
      if (root in node) patch[root] = null;
      continue;
    }
    const next = remove(current, rest);
    if (!isDeepEqual(current, next)) patch[root] = next;
  }

  return patch;
};

export const setStyleFieldOnEditor = (
  editor: SlateEditor,
  fieldName: string,
  value: string,
  setNodesOptions?: SetNodesOptions,
) => {
  const entries = setNodesOptions?.at
    ? [editor.api.node<TElement>(setNodesOptions.at)].filter(Boolean)
    : editor.api.blocks({ mode: 'lowest' });

  entries.forEach((entry) => {
    if (!entry) return;

    const [node, path] = entry;

    if (!ElementApi.isElement(node) || !editor.api.isBlock(node)) return;

    const fieldConfig = getElementStyleFieldConfigs(node, editor, path)[
      fieldName
    ];
    // A field the block doesn't offer there, such as the Theme of a block
    // inside a grid, can't be set.
    if (!fieldConfig) return;
    const definitions = getStyleDefinitionResolver(editor, node)(fieldName, {
      data: node as Record<string, unknown>,
      blockType:
        (typeof node.type === 'string' && node.type !== PLONE_BLOCK_TYPE
          ? node.type
          : (node as TElement & { '@type'?: string })['@type']) ?? undefined,
      fieldName,
    });

    const allowedValues = fieldConfig?.values?.length
      ? fieldConfig.values
      : definitions
          .map((definition: { name?: string }) => definition.name)
          .filter((name: string | undefined): name is string => !!name);

    if (!allowedValues.includes(value)) return;

    editor.tf.setNodes(
      buildStyleFieldPatch(node, fieldName, value, fieldConfig),
      {
        ...setNodesOptions,
        at: path,
      },
    );
  });
};

/**
 * Sets a style field back to its default. A field that doesn't store its
 * default, such as the Theme, is removed from the block.
 */
export const resetStyleFieldOnEditor = (
  editor: SlateEditor,
  fieldName: string,
  options?: SetNodesOptions,
) => {
  const entries = options?.at
    ? [editor.api.node<TElement>(options.at)]
    : editor.api.blocks<TElement>({ mode: 'lowest' });

  entries.forEach((entry) => {
    if (!entry || !ElementApi.isElement(entry[0])) return;

    const [node, path] = entry;
    const fieldConfig = getElementStyleFieldConfigs(node, editor, path)[
      fieldName
    ];
    if (!fieldConfig?.defaultValue) return;

    if (fieldConfig.storeDefault !== false) {
      setStyleFieldOnEditor(editor, fieldName, fieldConfig.defaultValue, {
        ...options,
        at: path,
      });
      return;
    }

    const patch = getClearedStyleField(node, fieldName, fieldConfig);
    if (Object.keys(patch).length) {
      editor.tf.setNodes(patch, { ...options, at: path });
    }
  });
};

/**
 * The CSS custom properties and the values of an element's style fields,
 * with the data of the container it's in.
 *
 * `path` is the path a renderer says the element has (see
 * `getElementPath`), which is taken when the document has the element
 * there. The style fields of a block depend on where it is, such as in a
 * container, so every element needs its path. Looking it up scans the
 * document where there is no DOM, as in the read-only rendering, so a lookup
 * for every element would make rendering quadratic.
 */
export const getElementStyleFields = (
  editor: SlateEditor | undefined,
  element: TElement,
  path?: Path,
) => {
  const elementPath = getElementPath(editor, element, path);
  const fieldConfigs = getElementStyleFieldConfigs(
    element,
    editor,
    elementPath,
  );
  if (!Object.keys(fieldConfigs).length) return { style: {}, values: {} };

  return resolveStyleFields({
    data: element as Record<string, unknown>,
    fieldConfigs,
    container: getContainerData(editor, elementPath),
    resolveDefinitions: getStyleDefinitionResolver(editor, element),
  });
};

export const BaseStyleFieldsPlugin = createSlatePlugin({
  key: STYLE_FIELDS_KEY,
  normalizeInitialValue: ({ value }) => {
    applyStyleFieldDefaultsInValue(value);
  },
  inject: {
    isBlock: true,
    nodeProps: {
      transformProps: (options) => {
        const { editor, element, props } = options;
        if (!element || !ElementApi.isElement(element)) {
          return props;
        }

        const { style: fieldsStyle, values } = getElementStyleFields(
          editor as SlateEditor,
          element,
          // The path the renderer gives the element.
          (options as { path?: Path }).path,
        );

        const surface = toSurfaceAttribute(fieldsStyle);
        if (surface['data-surface']) warnOfCyclicThemeReferences(fieldsStyle);
        const style = completeSurfaceStyle(fieldsStyle);

        const dataAttributes = {
          ...toStyleFieldDataAttributes(values),
          ...surface,
        };

        if (!Object.keys(style).length && !Object.keys(dataAttributes).length) {
          return props;
        }

        return {
          ...props,
          ...dataAttributes,
          style: {
            ...(props.style ?? {}),
            ...style,
          },
        };
      },
    },
  },
  extendEditor: ({ editor }) => {
    const createBlock = editor.api.create.block.bind(editor.api.create);
    const normalizeNode =
      typeof editor.normalizeNode === 'function'
        ? editor.normalizeNode.bind(editor)
        : () => undefined;

    editor.api.create.block = ((...args: any[]) =>
      withInsertedStyleFieldDefaults(createBlock(...args))) as any;

    // Top-level Plone blocks, and native blocks with a settings schema,
    // always carry their style field defaults, however they got there, so
    // the saved value is exactly what loading it produces.
    editor.normalizeNode = ((entry: any) => {
      const [node, path] = entry;

      if (
        ElementApi.isElement(node) &&
        PathApi.isPath(path) &&
        normalizeStyleFields(editor, node, path)
      ) {
        return;
      }

      normalizeNode(entry);
    }) as any;

    return editor;
  },
}).extendTransforms(({ editor }) => ({
  setStyleField: (
    fieldName: string,
    value: string,
    options?: SetNodesOptions,
  ) => {
    setStyleFieldOnEditor(editor, fieldName, value, options);
  },
  resetStyleField: (fieldName: string, options?: SetNodesOptions) => {
    resetStyleFieldOnEditor(editor, fieldName, options);
  },
}));

export const StyleFieldsPlugin = toPlatePlugin(BaseStyleFieldsPlugin);
