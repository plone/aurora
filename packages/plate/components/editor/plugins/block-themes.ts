import config from '@plone/registry';
import type { StyleDefinition } from '@plone/types';

import { fallbackTranslate, type TranslateFunction } from './i18n';
import type { BlockSettingsSchema } from './containers/types';

/*
 * Block themes, in the shape of volto-light-theme's: `config.blocks.themes`
 * lists them as style definitions (`{ name, label, style }`), and a block
 * stores the name of its theme in its `theme` field, at the top level of its
 * data. The `theme` field is a style field, so the style fields set the
 * theme's custom properties on the block, and `@plone/layout` paints it.
 *
 * Every block offers the field: Plone blocks, the Plate.js blocks of
 * `config.blocks.plateBlocksConfig`, and containers, such as the accordion
 * and the grid. A block config turns it off with `blockThemes: false`.
 * The blocks inside a container take the container's theme, so containers
 * leave the field out of their blocks' settings with
 * `withoutThemeField`.
 */

/** The name of the block theme field, as in volto-light-theme. */
export const THEME_FIELD = 'theme';

/** The widget of the Theme field, as volto-light-theme names it. */
export const THEME_WIDGET = 'themeColorSwatch';

/** The fieldset the Theme field goes in, as volto-light-theme names it. */
export const STYLING_FIELDSET = 'styling';

type BlocksRegistry = {
  themes?: StyleDefinition[];
  blocksConfig?: Record<string, { blockThemes?: boolean } | undefined>;
  plateBlocksConfig?: Record<string, { blockThemes?: boolean } | undefined>;
};

const getBlocksRegistry = (): BlocksRegistry =>
  ((config as unknown as { blocks?: BlocksRegistry })?.blocks ??
    {}) as BlocksRegistry;

/** The block themes of the site: `config.blocks.themes`. */
export const getBlockThemes = (): StyleDefinition[] => {
  const themes = getBlocksRegistry().themes;
  return Array.isArray(themes) ? themes : [];
};

/** The theme a block gets when it has none: the first one. */
export const getDefaultBlockTheme = (themes = getBlockThemes()) =>
  themes[0]?.name;

/**
 * Whether a block type offers a Theme: there are at least two themes to
 * choose from, and its block config doesn't set `blockThemes: false`.
 * `kind` says where its config is: `blocksConfig` for a Plone block,
 * `plateBlocksConfig` for a Plate.js block, which only offers a Theme if
 * it's listed there.
 */
export const offersBlockTheme = (
  blockType: string,
  kind: 'plone' | 'plate',
  themes = getBlockThemes(),
) => {
  if (themes.length < 2) return false;
  const registry = getBlocksRegistry();
  if (kind === 'plate') {
    const plateConfig = registry.plateBlocksConfig?.[blockType];
    return !!plateConfig && plateConfig.blockThemes !== false;
  }
  return registry.blocksConfig?.[blockType]?.blockThemes !== false;
};

/** An empty settings schema, for a block that has none. */
export const emptySettingsSchema = (title = ''): BlockSettingsSchema => ({
  title,
  fieldsets: [],
  properties: {},
  required: [],
});

/**
 * Adds the Theme field to a block's settings schema, in its `styling`
 * fieldset, after the block's own fields. A schema that has its own
 * `theme` field keeps it.
 */
export const withThemeField = (
  schema: BlockSettingsSchema,
  {
    themes = getBlockThemes(),
    t = fallbackTranslate,
  }: { themes?: StyleDefinition[]; t?: TranslateFunction } = {},
): BlockSettingsSchema => {
  if (themes.length < 2) return schema;
  if (schema.properties && THEME_FIELD in schema.properties) return schema;

  const fieldsets = schema.fieldsets ?? [];
  const styling = fieldsets.find(
    (fieldset) => fieldset.id === STYLING_FIELDSET,
  );

  return {
    ...schema,
    fieldsets: styling
      ? fieldsets.map((fieldset) =>
          fieldset === styling
            ? { ...fieldset, fields: [...fieldset.fields, THEME_FIELD] }
            : fieldset,
        )
      : [
          ...fieldsets,
          {
            id: STYLING_FIELDSET,
            title: t('plate.blockThemes.styling', { defaultValue: 'Styling' }),
            fields: [THEME_FIELD],
          },
        ],
    properties: {
      ...schema.properties,
      [THEME_FIELD]: {
        title: t('plate.blockThemes.theme', { defaultValue: 'Theme' }),
        widget: THEME_WIDGET,
        type: 'string',
        default: getDefaultBlockTheme(themes),
        choices: themes.map((theme) => [theme.name, theme.label]),
        // Only a theme an editor chose is saved: a block without one shows
        // the default, so adding block themes to a site doesn't change its
        // content.
        styleField: { storeDefault: false },
      },
    },
  } as BlockSettingsSchema;
};

/**
 * Leaves the Theme field out of the settings of a block inside a container:
 * it takes the container's theme. The block keeps the value it stored, and
 * applies it again outside the container.
 */
export const withoutThemeField = (
  schema: BlockSettingsSchema,
  description?: string,
): BlockSettingsSchema => {
  if (!(THEME_FIELD in (schema.properties ?? {}))) return schema;
  const properties = { ...schema.properties };
  delete properties[THEME_FIELD];
  return {
    ...schema,
    ...(description ? { description } : {}),
    fieldsets: schema.fieldsets
      .map((fieldset) => ({
        ...fieldset,
        fields: fieldset.fields.filter((field) => field !== THEME_FIELD),
      }))
      // The Styling fieldset that only held the Theme goes too.
      .filter(
        (fieldset) =>
          fieldset.fields.length > 0 || fieldset.id !== STYLING_FIELDSET,
      ),
    properties,
  };
};

/**
 * The definitions of the `theme` style field: the registry's
 * `styleFieldDefinition` utility, or, without one, as in Volto with
 * volto-light-theme, `config.blocks.themes`.
 */
export const withBlockThemeDefinitions =
  <A>(
    resolve: (fieldName: string, args: A) => readonly StyleDefinition[],
  ): ((fieldName: string, args: A) => readonly StyleDefinition[]) =>
  (fieldName, args) => {
    const definitions = resolve(fieldName, args);
    if (fieldName !== THEME_FIELD || definitions.length > 0) {
      return definitions;
    }
    return getBlockThemes();
  };
