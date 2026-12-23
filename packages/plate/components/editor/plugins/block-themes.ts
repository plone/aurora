import config from '@plone/registry';
import type { StyleDefinition } from '@plone/types';

import { fallbackTranslate, type TranslateFunction } from './i18n';
import type {
  BlockSettingsSchema,
  InnerBlockSchemaEnhancer,
} from './containers/types';

/*
 * Block themes: `config.blocks.themes` lists them as style definitions
 * (`{ name, label, style }`), and a block stores the name of its theme in its
 * `theme` field, at the top level of its data. The field and the themes'
 * custom properties have the names of volto-light-theme, so content moves
 * between Volto and Aurora: don't rename them. The `theme` field is a style
 * field, so the style fields set the theme's custom properties on the block,
 * and `@plone/layout` paints it.
 *
 * Every block offers the field: Plone blocks, the Plate.js blocks of
 * `config.blocks.plateBlocksConfig`, and containers, such as the accordion
 * and the grid. A block config turns it off with `blockThemes: false`.
 * The Theme is an Appearance field: the hosts render it in the Appearance
 * section, after a block's own settings (see `LAYOUT_AND_APPEARANCE_SECTIONS`).
 * The blocks inside a
 * container take the container's theme, so containers leave the field out
 * of their blocks' settings with `withContainerTheme`, and the hosts show
 * the theme they inherit instead.
 */

/** The name of the block theme field. */
export const THEME_FIELD = 'theme';

/** The widget of the Theme field. */
export const THEME_WIDGET = 'themeColorSwatch';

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
 * The theme a block shows for the name it stores: the default one without a
 * name, or with one the site no longer has, which `missing` gives.
 */
export const resolveBlockTheme = (
  stored: unknown,
  themes = getBlockThemes(),
): { theme?: StyleDefinition; missing?: string } => {
  const name = typeof stored === 'string' && stored ? stored : undefined;
  const theme = themes.find((item) => item.name === name);
  return theme ? { theme } : { theme: themes[0], missing: name };
};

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
 * A schema with at least one fieldset, so a `schemaEnhancer` can always add
 * its fields to the first one.
 */
export const withDefaultFieldset = (
  schema: BlockSettingsSchema,
): BlockSettingsSchema =>
  schema.fieldsets?.length
    ? schema
    : {
        ...schema,
        fieldsets: [{ id: 'default', title: 'Default', fields: [] }],
      };

/** The name of the size field, such as an image's, and of its widget. */
const SIZE_FIELD = 'size';

/**
 * The Layout and Appearance fields: the fields every block may have, whatever its own
 * settings are, in the sections the hosts render after the block's own
 * settings, always open: Layout, with its width, alignment and size, and
 * Appearance, with its theme. They are at the top level of the block's data.
 */
export const LAYOUT_AND_APPEARANCE_SECTIONS = {
  layout: ['blockWidth', 'align', SIZE_FIELD],
  appearance: [THEME_FIELD],
} as const;

export type LayoutAndAppearanceSection =
  keyof typeof LAYOUT_AND_APPEARANCE_SECTIONS;

export const LAYOUT_AND_APPEARANCE_FIELDS: readonly string[] = Object.values(
  LAYOUT_AND_APPEARANCE_SECTIONS,
).flat();

/**
 * Whether a schema's field belongs in the Layout or Appearance section. They
 * go by their names, but `size` is a common one: it only does with the `size`
 * widget, so another `size` field of an add-on stays in its fieldset.
 */
const isSectionField = (
  schema: Partial<BlockSettingsSchema> | undefined,
  fieldName: string,
) =>
  LAYOUT_AND_APPEARANCE_FIELDS.includes(fieldName) &&
  (fieldName !== SIZE_FIELD ||
    (schema?.properties?.[fieldName] as { widget?: string } | undefined)
      ?.widget === SIZE_FIELD);

/**
 * Whether a block offers a Layout or Appearance field. Wherever a schema lists
 * the field, the hosts render it in its section (see
 * `withoutLayoutAndAppearance`). A Layout field that no fieldset lists isn't
 * offered, as in any form: a block leaves it out while it doesn't apply, such
 * as an image's width without an image. The Theme only has to be in the
 * properties, where `withThemeField` adds it.
 */
export const isLayoutOrAppearanceField = (
  schema: Partial<BlockSettingsSchema> | undefined,
  fieldName: string,
) => {
  if (
    !isSectionField(schema, fieldName) ||
    !schema?.properties ||
    !(fieldName in schema.properties)
  ) {
    return false;
  }
  const property = schema.properties[fieldName] as
    { mode?: string } | undefined;
  if (property?.mode === 'hidden') return false;
  return (
    fieldName === THEME_FIELD ||
    !!schema.fieldsets?.some((fieldset) => fieldset.fields.includes(fieldName))
  );
};

/**
 * A block's settings schema for its own settings: the Layout and Appearance fields
 * leave its fieldsets, such as the width, alignment and size of an image's
 * Default fieldset, and a fieldset they leave empty goes too. The properties
 * stay, so the style fields still apply them.
 */
export const withoutLayoutAndAppearance = (
  schema: BlockSettingsSchema,
): BlockSettingsSchema => {
  const listed = (fieldset: { fields: string[] }) =>
    fieldset.fields.some((field) => isSectionField(schema, field));
  if (!schema?.fieldsets?.some(listed)) return schema;
  return {
    ...schema,
    fieldsets: schema.fieldsets
      .map((fieldset) =>
        listed(fieldset)
          ? {
              ...fieldset,
              fields: fieldset.fields.filter(
                (field) => !isSectionField(schema, field),
              ),
            }
          : fieldset,
      )
      // The first fieldset holds the block's own settings: it stays, even
      // empty, as the block's form.
      .filter((fieldset, index) => index === 0 || fieldset.fields.length > 0),
  };
};

/**
 * Adds the Theme field to a block's settings schema, as an Appearance field:
 * in its properties, so the style fields apply it, and in none of its
 * fieldsets, since the hosts render it in the Appearance section. A
 * schema that has its own `theme` field, such as volto-light-theme's, keeps
 * it, as a style field: the block is painted with the theme chosen there.
 */
export const withThemeField = (
  schema: BlockSettingsSchema,
  {
    themes = getBlockThemes(),
    t = fallbackTranslate,
  }: { themes?: StyleDefinition[]; t?: TranslateFunction } = {},
): BlockSettingsSchema => {
  if (themes.length < 2) return schema;
  if (schema.properties && THEME_FIELD in schema.properties) {
    const own = schema.properties[THEME_FIELD] as { styleField?: unknown };
    if (own?.styleField !== undefined) return schema;
    return {
      ...schema,
      properties: {
        ...schema.properties,
        [THEME_FIELD]: { ...own, styleField: { storeDefault: false } },
      },
    } as BlockSettingsSchema;
  }

  return {
    ...schema,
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
      // A fieldset that only held the Theme goes too, except the first one,
      // as in `withoutLayoutAndAppearance`.
      .filter((fieldset, index) => index === 0 || fieldset.fields.length > 0),
    properties,
  };
};

/**
 * A container's rule for the blocks inside it: they take its theme, so they
 * don't offer their own. In a container that has no Theme, such as one with
 * `blockThemes: false`, there is none to take, and they keep theirs.
 */
export const withContainerTheme: InnerBlockSchemaEnhancer = (
  schema,
  { container },
) =>
  offersBlockTheme(container.type, 'plate')
    ? withoutThemeField(schema)
    : schema;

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
