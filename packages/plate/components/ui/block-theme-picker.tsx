import * as React from 'react';

import type { StyleDefinition } from '@plone/types';
import { CustomRadio, RadioGroup } from '@plone/quanta';
import type { Path, SlateEditor, TElement } from 'platejs';
import { useEditorRef } from 'platejs/react';

import { getBlockThemes, THEME_FIELD } from '../editor/plugins/block-themes';
import { useTranslation } from '../editor/plugins/i18n';
import { getNativeBlockSchema } from '../editor/plugins/style-fields-plugin';

/*
 * Chooses a block theme, one of `config.blocks.themes`. Each choice shows
 * the theme's colors with its own custom properties, as
 * volto-light-theme's swatches do, so a theme that points at the roles,
 * such as `var(--secondary)`, shows the colors it gets.
 */

export type BlockThemePickerProps = {
  /** The name of the chosen theme. */
  value?: string | null;
  onChange: (name: string) => void;
  /** The themes to choose from. Default: `config.blocks.themes`. */
  themes?: StyleDefinition[];
  label?: string;
  description?: string;
  name?: string;
  isDisabled?: boolean;
  isReadOnly?: boolean;
  isRequired?: boolean;
  isInvalid?: boolean;
  errorMessage?: string;
  className?: string;
  onBlur?: () => void;
};

/** A theme's colors, with what the page has where the theme has none. */
export function BlockThemeSwatch({ theme }: { theme: StyleDefinition }) {
  return (
    <span
      aria-hidden="true"
      data-block-theme-swatch={theme.name}
      className={`
        flex size-7 items-center justify-center rounded-full border border-quanta-silver text-xs
        font-semibold
      `}
      style={{
        ...(theme.style as React.CSSProperties),
        background: 'var(--theme-color, var(--background, #fff))',
        color: 'var(--theme-foreground-color, var(--foreground, #000))',
      }}
    >
      Aa
    </span>
  );
}

export function BlockThemePicker({
  value,
  onChange,
  themes = getBlockThemes(),
  label,
  description,
  name,
  isDisabled,
  isReadOnly,
  isRequired,
  isInvalid,
  errorMessage,
  className,
  onBlur,
}: BlockThemePickerProps) {
  if (themes.length < 2) return null;

  return (
    <RadioGroup
      label={label}
      description={description}
      name={name}
      value={value ?? themes[0]?.name ?? null}
      onChange={onChange}
      onBlur={onBlur}
      orientation="horizontal"
      isDisabled={isDisabled}
      isReadOnly={isReadOnly}
      isRequired={isRequired}
      isInvalid={isInvalid}
      errorMessage={errorMessage}
      validationBehavior="aria"
      className={className}
      data-block-theme-picker=""
    >
      <span className="flex flex-wrap gap-1">
        {themes.map((theme) => (
          <CustomRadio
            key={theme.name}
            value={theme.name}
            className={({ isSelected }) =>
              `
                flex h-auto w-auto min-w-14 cursor-pointer flex-col items-center gap-1
                rounded-md px-2 py-1.5 text-xs text-quanta-iron
                ${
                  isSelected
                    ? 'bg-quanta-arctic ring-2 ring-quanta-sapphire'
                    : 'hover:bg-quanta-snow'
                }
              `
            }
          >
            <BlockThemeSwatch theme={theme} />
            <span>{theme.label}</span>
          </CustomRadio>
        ))}
      </span>
    </RadioGroup>
  );
}

/**
 * Whether a Plate.js block offers a Theme where it is: it's listed in
 * `config.blocks.plateBlocksConfig`, at the top level or in a container
 * whose rules keep it, and there are themes to choose from.
 */
export const offersNativeBlockTheme = (
  editor: SlateEditor,
  node: TElement,
  path: Path,
) => {
  const blockSchema = getNativeBlockSchema(editor, node, path);
  if (!blockSchema) return false;
  const schema = (
    typeof blockSchema === 'function'
      ? (blockSchema as (args: Record<string, unknown>) => unknown)({
          formData: node,
          data: node,
        })
      : blockSchema
  ) as { properties?: Record<string, unknown> };
  return THEME_FIELD in (schema?.properties ?? {});
};

/**
 * The Theme of a Plate.js block, in its settings form, such as the grid's
 * or the accordion's. Nothing when the block doesn't offer one there.
 */
export function BlockThemeSetting({
  node,
  path,
}: {
  node: TElement;
  path: Path | (() => Path);
}) {
  const editor = useEditorRef();
  const { t } = useTranslation();
  const at = typeof path === 'function' ? path() : path;
  if (!offersNativeBlockTheme(editor as unknown as SlateEditor, node, at)) {
    return null;
  }
  return (
    <BlockThemePicker
      label={t('plate.blockThemes.theme', { defaultValue: 'Theme' })}
      value={
        typeof node[THEME_FIELD] === 'string'
          ? (node[THEME_FIELD] as string)
          : undefined
      }
      onChange={(theme) => {
        const target = typeof path === 'function' ? path() : path;
        editor.tf.setNodes({ [THEME_FIELD]: theme }, { at: target });
      }}
    />
  );
}
