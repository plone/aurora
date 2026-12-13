import * as React from 'react';

import type { StyleDefinition } from '@plone/types';
import { CustomRadio, RadioGroup } from '@plone/quanta';
import type { Path, SlateEditor, TElement } from 'platejs';

import { cn } from '../../lib/utils';
import { getBlockThemes, THEME_FIELD } from '../editor/plugins/block-themes';
import {
  fallbackTranslate,
  type TranslateFunction,
} from '../editor/plugins/i18n';
import { getNativeBlockSchema } from '../editor/plugins/style-fields-plugin';

/*
 * Chooses a block theme, one of `config.blocks.themes`. Each choice shows
 * the theme's colors with its own custom properties, as
 * volto-light-theme's swatches do, so a theme that points at the roles,
 * such as `var(--secondary)`, shows the colors it gets. The first theme is
 * the default: a block without a theme of its own shows it.
 */

export type BlockThemePickerProps = {
  /**
   * The name of the theme the block stores, if any. Without one, the
   * default theme is chosen.
   */
  value?: string | null;
  onChange: (name: string) => void;
  /**
   * Goes back to the default theme, by removing the stored one. The picker
   * offers it while the block stores a theme other than the default.
   */
  onReset?: () => void;
  /** The themes to choose from. Default: `config.blocks.themes`. */
  themes?: StyleDefinition[];
  /** Translates the picker's own texts. */
  t?: TranslateFunction;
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
export function BlockThemeSwatch({
  theme,
  className,
}: {
  theme: StyleDefinition;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      data-block-theme-swatch={theme.name}
      className={cn(
        `
          flex size-7 shrink-0 items-center justify-center rounded-full border border-quanta-silver
          text-xs font-semibold
        `,
        className,
      )}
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
  onReset,
  themes = getBlockThemes(),
  t = fallbackTranslate,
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

  const defaultName = themes[0]!.name;
  const stored = value ?? undefined;
  // A theme the site no longer has: the block shows the default one.
  const missing = !!stored && !themes.some((theme) => theme.name === stored);
  const chosen = stored && !missing ? stored : defaultName;
  const canReset =
    !!onReset && !!stored && stored !== defaultName && !isReadOnly;

  return (
    <div className={cn('flex flex-col gap-2', className)}>
      <RadioGroup
        label={label}
        description={description}
        name={name}
        value={chosen}
        onChange={onChange}
        onBlur={onBlur}
        orientation="horizontal"
        isDisabled={isDisabled}
        isReadOnly={isReadOnly}
        isRequired={isRequired}
        isInvalid={isInvalid}
        errorMessage={errorMessage}
        validationBehavior="aria"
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
              {theme.name === defaultName && (
                // The name of the choice stays the theme's.
                <span
                  aria-hidden="true"
                  className="text-[0.625rem] text-quanta-pigeon"
                  data-block-theme-default=""
                >
                  {t('plate.blockThemes.default', {
                    defaultValue: 'default',
                  })}
                </span>
              )}
            </CustomRadio>
          ))}
        </span>
      </RadioGroup>
      {missing && (
        <p className="text-xs text-quanta-iron" data-block-theme-missing="">
          {t('plate.blockThemes.missing', {
            defaultValue:
              "The theme “{{name}}” doesn't exist anymore. The block shows the default theme.",
            name: stored,
          })}
        </p>
      )}
      {canReset && (
        <button
          type="button"
          className={`
            self-start rounded-sm text-xs text-quanta-sapphire underline-offset-2
            hover:underline
            focus-visible:ring-2 focus-visible:ring-quanta-sapphire focus-visible:outline-none
          `}
          onClick={onReset}
        >
          {t('plate.blockThemes.reset', { defaultValue: 'Reset to default' })}
        </button>
      )}
    </div>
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
