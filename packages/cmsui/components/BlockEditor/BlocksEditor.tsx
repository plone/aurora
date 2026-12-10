import * as React from 'react';
import { useLocation } from 'react-router';
import { useTranslation } from 'react-i18next';
import {
  PlateEditor,
  type PlateNotify,
  type Value,
} from '@plone/plate/components/editor';
import plateBlockSomersaultConfig from '@plone/plate/config/presets/somersault-editor';
import { MAIN_REGION, PLATE_TYPE } from '@plone/plate/constants';
import { useFormContext } from '@plone/helpers';
import config from '@plone/registry';
import { getDefaultBlocksValue, getInitialFocusPath } from './initialBlocks';

/** The editor's notifications, such as "Panel deleted", as Aurora's toasts. */
export const notifyWithToasts: PlateNotify = ({
  title,
  description,
  variant,
  action,
  timeout,
}) => {
  const key = config.getUtility({ name: 'show', type: 'toast' }).method(
    {
      title,
      description,
      className: variant === 'error' ? 'error' : undefined,
      action,
    },
    { timeout },
  );
  return () => {
    config.getUtility({ name: 'close', type: 'toast' }).method(key);
  };
};

interface BlocksEditorProps {
  /**
   * The value to start with when the `main` region is empty, from
   * `getInitialBlocksValue`. Without it, a title and an empty paragraph.
   */
  initialValue?: Value;
  /**
   * The node, or the Plone block `@type`, where the cursor starts, from
   * `config.blocks.initialBlocksFocus`. Without it, the editor keeps its default.
   */
  initialBlocksFocus?: string;
}

const getSidebar = () =>
  typeof document === 'undefined' ? null : document.getElementById('sidebar');

const BlocksEditor = ({
  initialValue,
  initialBlocksFocus,
}: BlocksEditorProps) => {
  // The editor only writes the blocks. It reads the form once, below, to build
  // Plate's initial value, so it does not subscribe to the form: every
  // keystroke in Plate changes the blocks, and a subscription would re-render
  // the editor host each time.
  const form = useFormContext();
  const somersaultPath = `blocks.${MAIN_REGION}`;
  const location = useLocation();
  // Plate's i18n contract follows react-i18next, so `t` is passed as is.
  // Plate re-renders its translated UI when the language changes.
  const { t, i18n } = useTranslation();

  // Keep the initial Plate value stable across parent re-renders.
  // If we pass a freshly derived value on each change, Plate treats it as a
  // new controlled value and media nodes (like images) can visually blink.
  const stableInitialValueRef = React.useRef<{
    key: string;
    value: Value;
    focusPath?: number[];
  } | null>(null);
  const stableInitialValueKey = location.pathname;

  if (stableInitialValueRef.current?.key !== stableInitialValueKey) {
    const somersaultBlock = form.getFieldValue(somersaultPath);
    const metadataTitle = (form.getFieldValue('title') as string) ?? '';
    const value: Value =
      (((somersaultBlock as any)?.value as Value | undefined) ?? []).length > 0
        ? ((somersaultBlock as any).value as Value)
        : (initialValue ?? getDefaultBlocksValue(metadataTitle));
    stableInitialValueRef.current = {
      key: stableInitialValueKey,
      value,
      focusPath: initialBlocksFocus
        ? getInitialFocusPath(value, initialBlocksFocus)
        : undefined,
    };
  }

  return (
    <PlateEditor
      // The content root, as in the Public UI: themes declare their content
      // tokens on `.content-area`, so they apply to the blocks in the editor
      // too without touching the CMSUI chrome.
      className="content-area"
      // cmsui's own plugins come from `config/plate-editor.ts`.
      editorConfig={plateBlockSomersaultConfig}
      t={t}
      language={i18n.language}
      notify={notifyWithToasts}
      value={stableInitialValueRef.current.value}
      initialFocusPath={stableInitialValueRef.current.focusPath}
      // Block settings, such as the accordion's, render in the sidebar.
      settingsContainer={getSidebar}
      onChange={(options) => {
        const previousBlock = form.getFieldValue(somersaultPath) as
          Record<string, unknown> | undefined;
        form.setFieldValue(somersaultPath, {
          ...(previousBlock ?? {}),
          '@type': PLATE_TYPE,
          value: options.value as unknown as Value[],
        });
      }}
    />
  );
};

export default BlocksEditor;
