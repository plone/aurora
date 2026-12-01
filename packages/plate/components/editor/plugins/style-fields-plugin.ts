import {
  applyStyleFieldDefaultsInData,
  getStyleFieldsFromBlockSchema,
  getStyleFieldDefinitionsFromRegistry,
  isDeepEqual,
  PLONE_BLOCK_TYPE,
  resolveStyleFields,
  setStyleFieldValue,
} from '@plone/helpers';
import config from '@plone/registry';
import type { BlockConfigBase, BlocksFormData } from '@plone/types';
import {
  createSlatePlugin,
  ElementApi,
  PathApi,
  type SetNodesOptions,
  type SlateEditor,
  type TElement,
} from 'platejs';
import { toPlatePlugin } from 'platejs/react';

import {
  completeSurfaceStyle,
  toSurfaceAttribute,
  warnOfCyclicThemeReferences,
} from './block-theme-surface';

export const STYLE_FIELDS_KEY = 'styleFields';
const DEFAULT_BLOCK_WIDTH = 'default';
type StyleFieldConfig = {
  defaultValue?: string;
  values?: readonly string[];
  path?: string;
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

const getElementStyleFieldConfigs = (
  element?: TElement | null,
): Record<string, StyleFieldConfig> => {
  if (!element) return {};

  if (element.type === PLONE_BLOCK_TYPE) {
    const blockType = (element as TElement & { '@type'?: unknown })['@type'];

    if (typeof blockType !== 'string') return {};

    const blockConfig = (config.blocks as Record<string, unknown>)
      .blocksConfig as Record<string, BlockConfigBase> | undefined;

    const currentBlockConfig = blockConfig?.[blockType];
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
): T => {
  const fieldConfigs = getElementStyleFieldConfigs(element);
  const nextElement = { ...element } as Record<string, unknown>;
  const nextStyles = nextElement['styles'];

  if (isRecord(nextStyles)) {
    nextElement['styles'] = { ...nextStyles };
  }

  applyStyleFieldDefaultsInData({
    data: nextElement,
    fieldConfigs,
    container: undefined,
    resolveDefinitions: getStyleFieldDefinitionsFromRegistry,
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

const normalizeTopLevelStyleFields = (
  editor: SlateEditor,
  element: TElement,
  path: number[],
) => {
  if (path.length !== 1 || element.type !== PLONE_BLOCK_TYPE) return false;

  const nextElement = applyStyleFieldDefaultsToElement(element) as Record<
    string,
    unknown
  >;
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
      resolveDefinitions: getStyleFieldDefinitionsFromRegistry,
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

    const fieldConfig = getElementStyleFieldConfigs(node)[fieldName];
    const definitions = getStyleFieldDefinitionsFromRegistry(fieldName, {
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

export const resetStyleFieldOnEditor = (
  editor: SlateEditor,
  fieldName: string,
  options?: SetNodesOptions,
) => {
  const blockEntry = editor.api.block();
  const block =
    blockEntry && ElementApi.isElement(blockEntry[0])
      ? blockEntry[0]
      : undefined;
  const defaultValue = block
    ? getElementStyleFieldConfigs(block)[fieldName]?.defaultValue
    : undefined;

  if (!defaultValue) return;

  setStyleFieldOnEditor(editor, fieldName, defaultValue, options);
};

export const BaseStyleFieldsPlugin = createSlatePlugin({
  key: STYLE_FIELDS_KEY,
  normalizeInitialValue: ({ value }) => {
    applyStyleFieldDefaultsInValue(value);
  },
  inject: {
    isBlock: true,
    nodeProps: {
      transformProps: ({ element, props }) => {
        if (!element || !ElementApi.isElement(element)) {
          return props;
        }

        const { style: fieldsStyle, values } = resolveStyleFields({
          data: element as Record<string, unknown>,
          fieldConfigs: getElementStyleFieldConfigs(element),
          container: undefined,
          resolveDefinitions: getStyleFieldDefinitionsFromRegistry,
        });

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

    // Top-level Plone blocks always carry their style field defaults, however
    // they got there, so the saved value is exactly what
    // `normalizeInitialValue` produces on load.
    editor.normalizeNode = ((entry: any) => {
      const [node, path] = entry;

      if (
        ElementApi.isElement(node) &&
        PathApi.isPath(path) &&
        normalizeTopLevelStyleFields(editor, node, path)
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
