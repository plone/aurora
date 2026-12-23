import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { Button, Input } from '@plone/quanta';
import { ArrowrightIcon, WorldIcon } from '@plone/icons';
import { useTranslation } from 'react-i18next';
import { useObjectBrowserContext } from './ObjectBrowserContext';
import { parseManualLink, resolveManualLink } from './manualLink';

export type ObjectBrowserLinkInputProps = {
  /**
   * `field` fits in the row of the widget, next to the browser's button.
   * `placeholder` is the URL box of the empty block placeholders: a white
   * box with a globe icon and a round submit button.
   */
  variant?: 'field' | 'placeholder';
  placeholder?: string;
};

/**
 * Selects an item by its URL instead of browsing: a path or URL of the site
 * selects that item, with its metadata, and any other URL selects an external
 * link. Enter or the arrow button submits it.
 */
export function ObjectBrowserLinkInput({
  variant = 'field',
  placeholder,
}: ObjectBrowserLinkInputProps) {
  const { t } = useTranslation();
  const { selectItem } = useObjectBrowserContext();
  const [value, setValue] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [resolving, setResolving] = useState(false);
  const controllerRef = useRef<AbortController | null>(null);

  useEffect(() => () => controllerRef.current?.abort(), []);

  const submit = async () => {
    if (!value.trim() || resolving) return;
    const link = parseManualLink(
      value,
      typeof window !== 'undefined' ? window.location.origin : undefined,
    );
    if (!link) {
      setError(t('cmsui.objectbrowserwidget.linkInvalid'));
      return;
    }
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setError(null);
    setResolving(true);
    try {
      const item = await resolveManualLink(link, controller.signal);
      if (controller.signal.aborted) return;
      setValue('');
      selectItem(item);
    } catch {
      if (!controller.signal.aborted) {
        setError(t('cmsui.objectbrowserwidget.linkNotResolved'));
      }
    } finally {
      if (!controller.signal.aborted) setResolving(false);
    }
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    // The block editor around the widget mustn't see Enter.
    event.stopPropagation();
    if (event.key !== 'Enter') return;
    event.preventDefault();
    submit();
  };

  const input = (
    <Input
      aria-label={t('cmsui.objectbrowserwidget.linkLabel')}
      aria-invalid={error ? true : undefined}
      className={
        variant === 'placeholder'
          ? `
            h-full rounded-none bg-transparent px-0 py-0 font-medium
            placeholder:text-quanta-sapphire
            hover:bg-transparent
            focus:bg-transparent
            active:bg-transparent
          `
          : `
            min-w-0 flex-1 rounded-none bg-transparent px-0 py-2
            hover:bg-transparent
            focus:bg-transparent
            active:bg-transparent
          `
      }
      value={value}
      disabled={resolving}
      placeholder={
        placeholder || t('cmsui.objectbrowserwidget.linkPlaceholder')
      }
      onChange={(event) => {
        setValue(event.target.value);
        if (error) setError(null);
      }}
      onKeyDown={onKeyDown}
    />
  );

  const status = resolving ? (
    <p className="text-sm text-quanta-pigeon" role="status">
      {t('cmsui.objectbrowserwidget.linkResolving')}
    </p>
  ) : error ? (
    <p className="text-sm text-quanta-candy" role="alert">
      {error}
    </p>
  ) : null;

  if (variant === 'field') {
    return (
      <div className="flex min-w-0 flex-1 flex-col">
        {input}
        {status}
      </div>
    );
  }

  return (
    <>
      <div
        className={`
          flex h-9 max-w-90 min-w-0 flex-1 basis-48 items-center gap-3 rounded-md bg-quanta-air pl-3
          text-quanta-sapphire
        `}
      >
        <WorldIcon className="size-4.5 shrink-0" />
        {input}
      </div>
      <Button
        aria-label={t('cmsui.objectbrowserwidget.linkSubmit')}
        className="flex size-9 shrink-0 items-center justify-center p-2"
        type="button"
        variant="primary"
        accent
        isDisabled={resolving}
        onPress={submit}
      >
        <ArrowrightIcon className="size-5" />
      </Button>
      {status ? <div className="basis-full">{status}</div> : null}
    </>
  );
}

ObjectBrowserLinkInput.displayName = 'ObjectBrowserLinkInput';
