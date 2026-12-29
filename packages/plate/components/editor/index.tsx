import type { AnyPluginConfig, SlateEditor, TElement, Value } from 'platejs';
import { useEffect, useMemo, type ReactNode } from 'react';
import { isDeepEqual } from '@plone/helpers';
import { BlockSelectionPlugin } from '@platejs/selection/react';
import {
  Plate,
  usePlateEditor,
  type TPlateEditor,
  type PlateViewProps,
} from 'platejs/react';

import { Editor, EditorContainer, EditorView } from '../ui/editor';
import { EditorToaster } from '../ui/editor-toaster';
import {
  PlateHostProvider,
  type PlateHostContextValue,
} from './plate-host-context';
import {
  I18nPlugin,
  defaultLanguage,
  fallbackTranslate,
  RendererContentLanguageProvider,
  RendererTranslationProvider,
  translationFromIntl,
  type TranslateFunction,
} from './plugins/i18n';
import { NotifyPlugin, type PlateNotify } from './plugins/notify';
import { RendererSlotsContext, type RenderSlot } from './renderer-slots';

export function PlateEditor(props: {
  editorConfig: Parameters<typeof usePlateEditor>[0];
  value?: Value;
  /**
   * Translation function, react-i18next's `t` or an adapter with the same
   * signature. Pass a new one when the language changes to re-render
   * translated UI.
   */
  t?: TranslateFunction;
  /**
   * The current language, e.g. react-i18next's `i18n.language`, for `Intl`
   * formatting.
   */
  language?: string;
  /**
   * The content language: the language of the page being edited, or the
   * default language of the site for a page without one. What the editor
   * reads from the document and writes into it follows it, such as the
   * numbers and the results of table calculations, never `language`, the
   * language of the interface. Texts written into the document are asked from
   * `t` with the `lng` option. Without it, the content language is English.
   */
  contentLanguage?: string;
  /**
   * @deprecated Pass `t` and `language` instead. A react-intl `intl` object,
   * adapted internally.
   */
  intl?: any;
  children?: ReactNode;
  className?: string;
  /**
   * Shows the editor's notifications, such as "Panel deleted" with an Undo
   * action, with the host's own toasts. Returns a function that closes the
   * notification, when the host can. Without it, the editor shows them with
   * sonner, in a `Toaster` it renders.
   */
  notify?: PlateNotify;
  /**
   * Whether the editor renders a sonner `Toaster` for its notifications, when
   * there is no `notify`. Pass `false` when the host already renders one.
   * @default true
   */
  toaster?: boolean;
  /**
   * The element where block settings render, such as the host's sidebar.
   * Without it, settings open in a popover next to the block.
   */
  settingsContainer?: () => HTMLElement | null;
  /**
   * Reports the host's panels that lie over the page, so the editor's popovers
   * keep clear of them. Pass a stable function, see `PlateHostContextValue`.
   */
  observeInsets?: PlateHostContextValue['observeInsets'];
  /**
   * The path of the node where the cursor starts when the editor is created,
   * and where the editor takes the focus. Without it, the editor does not take
   * the focus.
   */
  initialFocusPath?: number[];
  onChange: (options: {
    editor: TPlateEditor<Value, AnyPluginConfig>;
    value: TElement[];
  }) => void;
}) {
  const legacy = useMemo(
    () =>
      props.intl?.formatMessage ? translationFromIntl(props.intl) : undefined,
    [props.intl],
  );
  const t = props.t ?? legacy?.t ?? fallbackTranslate;
  const language = props.language ?? legacy?.language ?? defaultLanguage;
  const { contentLanguage } = props;

  const host = useMemo(
    () => ({
      settingsContainer: props.settingsContainer,
      observeInsets: props.observeInsets,
    }),
    [props.settingsContainer, props.observeInsets],
  );

  const editor = usePlateEditor({
    // Normalize the loaded value so plugin invariants hold from the start
    // (e.g. the trailing paragraph from `TrailingBlockPlugin`, container
    // blockquotes). Before Plate v53, assigning node ids on mount made every
    // node dirty and had the same effect implicitly.
    shouldNormalizeEditor: true,
    ...props.editorConfig,
    plugins: [
      ...(props.editorConfig?.plugins ?? []),
      I18nPlugin.configure({ options: { t, language, contentLanguage } }),
      NotifyPlugin.configure({ options: { notify: props.notify } }),
    ],
    value: props.value,
  });

  // The editor is created once; keep its translation in sync with the host.
  useEffect(() => {
    editor?.setOption(I18nPlugin, 't', t);
    editor?.setOption(I18nPlugin, 'language', language);
    editor?.setOption(I18nPlugin, 'contentLanguage', contentLanguage);
  }, [editor, t, language, contentLanguage]);

  useEffect(() => {
    editor?.setOption(NotifyPlugin, 'notify', props.notify);
  }, [editor, props.notify]);

  // Places the cursor where the host asks, once, for the editor it created.
  useEffect(() => {
    if (!editor || !props.initialFocusPath) return;
    const point = editor.api.start(props.initialFocusPath);
    if (point) editor.tf.select(point);
    editor.tf.focus();
    // Only for the editor that was created with the path.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editor]);

  // Normalizing the loaded value (block width defaults, trailing paragraph...)
  // happens before Plate mounts and does not trigger `onChange`. Report it, so
  // saving the form stores what the editor shows instead of the raw value; an
  // unedited page would otherwise gain these changes on its next edit.
  useEffect(() => {
    if (editor && props.value && !isDeepEqual(editor.children, props.value)) {
      props.onChange?.({ editor, value: editor.children as TElement[] });
    }
    // Only for the value the editor was created with.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editor]);

  return (
    <PlateHostProvider value={host}>
      <Plate
        editor={editor}
        onChange={(options) => {
          props.onChange?.(options);
        }}
      >
        {/* Provides editor context */}
        <EditorContainer className="">
          {/* Styles the editor area */}
          <Editor
            className={props.className}
            variant="block"
            placeholder="Type text..."
          />
        </EditorContainer>
        {props.children}
        {!props.notify && props.toaster !== false && <EditorToaster />}
      </Plate>
    </PlateHostProvider>
  );
}

export type { Value } from 'platejs';
export { ElementApi, type Path } from 'platejs';
export type { PlateNotification, PlateNotify } from './plugins/notify';
export {
  PlateController,
  createPlatePlugin,
  useEditorRef,
  useEditorSelector,
} from 'platejs/react';
export { BlockSelectionPlugin };
export {
  RendererSlotsContext,
  useRendererSlot,
  type RenderSlot,
} from './renderer-slots';
export { getClosestPloneBlockEntry } from './plugins/plone-block-adapter';
export {
  enhanceInnerBlockSchema,
  getBlockConfig,
  getBlockContainer,
  getBlockLabel,
  type BlockContainerSpec,
} from './plugins/containers';
export {
  getNodeSettings,
  getSettingsTarget,
  setSettingsTarget,
  type NodeSettingsDeclaration,
  type SettingsTarget,
} from './plugins/block-settings';
export {
  usePlateHost,
  type HostInsets,
  type PlateHostContextValue,
} from './plate-host-context';

export function PlateRenderer(
  props: Omit<
    PlateViewProps & {
      editorConfig: Parameters<typeof usePlateEditor>[0];
      value: Value;
      /**
       * Renders the components registered for a slot, such as `belowTitle`,
       * which the title renders below the page title.
       */
      renderSlot?: RenderSlot;
      /**
       * Translation function for the controls of the content, such as the sort
       * buttons of a table, with the same contract as `PlateEditor`'s `t`.
       */
      t?: TranslateFunction;
      /** The current language of the interface, for `Intl` formatting. */
      language?: string;
      /**
       * The content language: the language of the page being shown, or the
       * default language of the site for a page without one. Sorting a table
       * reads numbers and compares text by it, and the calculations of a
       * filtered table are written in it, with the same contract as
       * `PlateEditor`'s `contentLanguage`.
       */
      contentLanguage?: string;
    },
    'editor'
  >,
) {
  const {
    editorConfig,
    renderSlot,
    t,
    language = defaultLanguage,
    contentLanguage,
    ...rest
  } = props;
  // Without a `t`, the static components take the editor's translation.
  const translation = useMemo(
    () => (t ? { t, i18n: { language } } : null),
    [t, language],
  );

  const editor = usePlateEditor({
    ...editorConfig,
    value: props.value,
  }) as unknown as TPlateEditor<Value, AnyPluginConfig>;

  return (
    <RendererTranslationProvider value={translation}>
      <RendererContentLanguageProvider value={contentLanguage}>
        <RendererSlotsContext.Provider value={renderSlot}>
          <Plate editor={editor} readOnly>
            <EditorView
              {...rest}
              editor={editor as unknown as SlateEditor}
              className={props.className}
            />
          </Plate>
        </RendererSlotsContext.Provider>
      </RendererContentLanguageProvider>
    </RendererTranslationProvider>
  );
}

PlateRenderer.displayName = 'PlateRenderer';
