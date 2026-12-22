import * as React from 'react';

import {
  autoUpdate,
  flip,
  offset,
  shift,
  useFloating,
} from '@platejs/floating';
import type { StyleDefinition } from '@plone/types';
import { useFocusVisible } from 'react-aria';
import { Radio, RadioGroup as RACRadioGroup } from 'react-aria-components';
import type { Path, SlateEditor, TElement } from 'platejs';
import { createPortal } from 'react-dom';

import { usePortalContainer } from '../../hooks/use-portal-container';
import { cn } from '../../lib/utils';
import {
  getBlockThemes,
  resolveBlockTheme,
  THEME_FIELD,
} from '../editor/plugins/block-themes';
import {
  fallbackTranslate,
  type TranslateFunction,
} from '../editor/plugins/i18n';
import { getNativeBlockSchema } from '../editor/plugins/style-fields-plugin';

/*
 * Chooses a block theme, one of `config.blocks.themes`. Each choice is a
 * swatch with the theme's colors, set with its own custom properties as
 * volto-light-theme's swatches do, so a theme that points at the roles,
 * such as `var(--secondary)`, shows the colors it gets. Hovering a swatch,
 * or reaching it with the keyboard, shows a preview of a block with that
 * theme. A touch screen has no hover, so it shows the preview of the chosen
 * theme below the swatches. The first theme is the default: a block without a
 * theme of its own shows it.
 */

export type BlockThemePickerProps = {
  /**
   * The name of the theme the block stores, if any. Without one, the
   * default theme is chosen.
   */
  value?: string | null;
  /** Several blocks with different themes: none is chosen. */
  isMixed?: boolean;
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
const themeColors = (theme: StyleDefinition): React.CSSProperties => ({
  ...(theme.style as React.CSSProperties),
  background: 'var(--theme-color, var(--background, #fff))',
  color: 'var(--theme-foreground-color, var(--foreground, #000))',
});

/** A theme's colors, in a round swatch. */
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
          flex size-8 shrink-0 items-center justify-center rounded-full border border-quanta-silver
          text-[0.6875rem] font-bold
        `,
        className,
      )}
      style={themeColors(theme)}
    >
      Aa
    </span>
  );
}

/** A title, some text and a link, in a theme's colors. */
function BlockThemeCard({
  theme,
  t,
}: {
  theme: StyleDefinition;
  t: TranslateFunction;
}) {
  return (
    <div
      className="flex flex-col gap-1 rounded-md border border-black/5 p-3"
      style={themeColors(theme)}
    >
      <span className="text-sm font-bold">
        {t('plate.blockThemes.previewTitle', { defaultValue: 'Block title' })}
      </span>
      <span className="text-xs leading-snug opacity-85">
        {t('plate.blockThemes.previewText', {
          defaultValue: 'This is how text looks with this theme.',
        })}
      </span>
      <span
        className="text-xs font-semibold underline"
        style={{ color: 'var(--link-foreground-color, currentColor)' }}
      >
        {t('plate.blockThemes.previewLink', { defaultValue: 'A link' })}
      </span>
    </div>
  );
}

/**
 * What a block looks like with a theme: a title, some text and a link, in
 * the theme's colors. The picker shows it while a swatch is hovered or has
 * the keyboard focus. It floats next to its anchor, above it when there is no
 * room below, so it neither scrolls nor is cut off by the settings sidebar.
 */
export function BlockThemePreview({
  theme,
  anchor,
  caption,
  t = fallbackTranslate,
  className,
}: {
  theme: StyleDefinition;
  /** The element the preview sits next to. */
  anchor: HTMLElement | null;
  caption?: string;
  t?: TranslateFunction;
  className?: string;
}) {
  const container = usePortalContainer();
  const { refs, floatingStyles } = useFloating({
    open: true,
    placement: 'bottom-start',
    strategy: 'fixed',
    elements: { reference: anchor },
    middleware: [offset(4), flip({ padding: 8 }), shift({ padding: 8 })],
    whileElementsMounted: autoUpdate,
  });

  return createPortal(
    <div
      ref={refs.setFloating}
      style={floatingStyles}
      aria-hidden="true"
      data-block-theme-preview={theme.name}
      className={cn(
        `
          pointer-events-none z-50 w-60 rounded-lg border border-quanta-silver bg-quanta-air p-2
          shadow-lg
        `,
        className,
      )}
    >
      <BlockThemeCard theme={theme} t={t} />
      {caption && (
        <div className="px-0.5 pt-1.5 text-[0.6875rem] text-quanta-iron">
          {caption}
        </div>
      )}
    </div>,
    container ?? document.body,
  );
}

/** Says that the theme a block or its container stores no longer exists. */
export function MissingBlockTheme({
  name,
  t = fallbackTranslate,
  className,
}: {
  name: string;
  t?: TranslateFunction;
  className?: string;
}) {
  return (
    <p
      className={cn(
        `
          rounded-md border border-quanta-banana bg-quanta-cream px-2.5 py-2 text-xs leading-snug
          text-quanta-bronze
        `,
        className,
      )}
      data-block-theme-missing=""
    >
      {t('plate.blockThemes.missing', {
        defaultValue:
          "The theme “{{name}}” doesn't exist anymore. The block shows the default theme.",
        name,
      })}
    </p>
  );
}

const linkButtonClass = `
  rounded-sm text-xs text-quanta-sapphire underline-offset-2
  hover:underline
  focus-visible:ring-2 focus-visible:ring-quanta-sapphire focus-visible:outline-none
`;

export function BlockThemePicker({
  value,
  isMixed = false,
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
  const labelId = React.useId();
  const [hovered, setHovered] = React.useState<string | null>(null);
  const [focused, setFocused] = React.useState<string | null>(null);
  const [anchor, setAnchor] = React.useState<HTMLElement | null>(null);
  const { isFocusVisible } = useFocusVisible();
  if (themes.length < 2) return null;

  const defaultName = themes[0]!.name;
  const stored = isMixed ? undefined : (value ?? undefined);
  // A theme the site no longer has: the block shows the default one.
  const { theme: shown, missing } = resolveBlockTheme(stored, themes);
  const chosen = isMixed ? null : shown!.name;
  const canReset =
    !!onReset &&
    (isMixed || (!!stored && stored !== defaultName)) &&
    !isReadOnly &&
    !isDisabled;
  const previewName = hovered ?? (isFocusVisible ? focused : null);
  const preview = themes.find((theme) => theme.name === previewName);

  return (
    <div className={cn('flex flex-col gap-2', className)}>
      {(label || canReset) && (
        <div className="flex items-center justify-between gap-2">
          {label && (
            <span
              id={labelId}
              className="text-xs font-medium text-quanta-pigeon"
            >
              {label}
            </span>
          )}
          {canReset && (
            <button type="button" className={linkButtonClass} onClick={onReset}>
              {t('plate.blockThemes.reset', {
                defaultValue: 'Reset to default',
              })}
            </button>
          )}
        </div>
      )}
      {missing && <MissingBlockTheme name={missing} t={t} />}
      <RACRadioGroup
        ref={setAnchor}
        aria-labelledby={label ? labelId : undefined}
        name={name}
        value={chosen}
        onChange={onChange}
        onBlur={onBlur}
        orientation="horizontal"
        isDisabled={isDisabled}
        isReadOnly={isReadOnly}
        isRequired={isRequired}
        isInvalid={isInvalid}
        validationBehavior="aria"
        className="flex flex-col gap-1"
        data-block-theme-picker=""
      >
        <div className="flex flex-wrap gap-1">
          {themes.map((theme) => {
            const isDefault = theme.name === defaultName;
            // A missing theme: the default is what the block shows, but
            // not what it stores.
            const shownOnly = !!missing && isDefault;
            return (
              <Radio
                key={theme.name}
                value={theme.name}
                onHoverChange={(isHovering) =>
                  setHovered((current) =>
                    isHovering
                      ? theme.name
                      : current === theme.name
                        ? null
                        : current,
                  )
                }
                onFocusChange={(isFocused) =>
                  setFocused((current) =>
                    isFocused
                      ? theme.name
                      : current === theme.name
                        ? null
                        : current,
                  )
                }
                className={({ isSelected, isFocusVisible: focusRing }) =>
                  cn(
                    `
                      flex w-14 cursor-pointer flex-col items-center gap-1 rounded-lg px-1 pt-1.5
                      pb-1 outline-none
                      data-disabled:cursor-default data-disabled:opacity-50
                    `,
                    isSelected && !shownOnly
                      ? 'bg-quanta-arctic'
                      : 'hover:bg-quanta-snow',
                    focusRing && 'ring-2 ring-quanta-sapphire',
                  )
                }
              >
                {({ isSelected }) => (
                  <>
                    <BlockThemeSwatch
                      theme={theme}
                      className={cn(
                        isSelected &&
                          !shownOnly &&
                          'border-2 border-quanta-sapphire',
                        shownOnly &&
                          'border-2 border-dashed border-quanta-sapphire',
                      )}
                    />
                    <span
                      className="w-full truncate text-center text-[0.6875rem] text-quanta-iron"
                      title={theme.label}
                    >
                      {theme.label}
                    </span>
                    {isDefault ? (
                      // The name of the choice stays the theme's.
                      <span
                        aria-hidden="true"
                        className="text-[0.625rem] leading-none text-quanta-pigeon"
                        data-block-theme-default=""
                      >
                        {t('plate.blockThemes.default', {
                          defaultValue: 'default',
                        })}
                      </span>
                    ) : (
                      <span aria-hidden="true" className="h-2.5" />
                    )}
                  </>
                )}
              </Radio>
            );
          })}
        </div>
        {preview && (
          <BlockThemePreview
            theme={preview}
            anchor={anchor}
            t={t}
            caption={
              preview.name === chosen && !missing
                ? t('plate.blockThemes.previewChosen', {
                    defaultValue: '{{theme}} · chosen',
                    theme: preview.label,
                  })
                : preview.label
            }
          />
        )}
      </RACRadioGroup>
      {!isMixed && (
        <div
          aria-hidden="true"
          data-block-theme-chosen-preview=""
          className={`
            hidden
            [@media(hover:none)]:block
          `}
        >
          <BlockThemeCard theme={shown!} t={t} />
        </div>
      )}
      {description && (
        <p className="text-xs text-quanta-pigeon">{description}</p>
      )}
      {isInvalid && errorMessage && (
        <p className="text-xs text-quanta-candy">{errorMessage}</p>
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
