import Checkbox from '@plone/icons/svg/checkbox.svg?react';
import Close from '@plone/icons/svg/close.svg?react';
import Properties from '@plone/icons/svg/properties.svg?react';
import Settings from '@plone/icons/svg/settings.svg?react';
import Thumbnails from '@plone/icons/svg/thumbnails.svg?react';
import { Link, Tab, TabList, TabPanel, Tabs } from '@plone/quanta';
import { FormProvider, useFieldValue, useFormStore } from '@plone/helpers';
import { Plug } from '@plone/layout/components/Pluggable';
import config from '@plone/registry';
import type { Value } from '@plone/plate/components/editor';
import type { Content } from '@plone/types';
import clsx from 'clsx';
import { useAtomValue } from 'jotai';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { Key } from 'react-aria-components';
import { useTranslation } from 'react-i18next';
import { useFetcher, type SubmitTarget } from 'react-router';
import SchemaFieldsets, { type FieldsetsSchema } from '../Form/SchemaFieldsets';
import {
  buildSchemaValidators,
  firstInvalidField,
  focusField,
} from '../Form/validation';
import { WidgetContextProvider } from '../Form/WidgetContext';
import Sidebar, { sidebarAtom, useToggleSidebar } from '../Sidebar/Sidebar';
import BlocksEditor from '../BlockEditor/BlocksEditor';
import { schemaHasBlocks } from '../BlockEditor/initialBlocks';
import { removeBlocksFields } from '../../helpers/contentSchema';
import { withOriginal, type SaveConflict } from '../../helpers/saveConflict';
import { useReportLock } from '../ContentLock/ContentLock';
import SaveConflictDialog from '../SaveConflictDialog/SaveConflictDialog';
import AsidePanel from './AsidePanel';
import EditorBreadcrumbs, { type EditorBreadcrumb } from './EditorBreadcrumbs';

export interface Schema extends FieldsetsSchema {
  title: string;
}

export interface AsidePanels {
  /** The panel's name, for assistive technology. */
  label?: string;
  header?: ReactNode;
  /** Shown next to the blocks editor. */
  blocks?: ReactNode;
  /** Shown next to the fields. A function gets the id of the fieldset shown. */
  content?: ReactNode | ((fieldset: string) => ReactNode);
}

export interface ContentFormProps {
  content: Content;
  /**
   * The path the form is about: the edited object, or the container a new
   * object is added to. Widgets such as the object browser start from it.
   */
  path: string;
  schema: Schema;
  /**
   * The trail to the item, ending with the item itself: its title, or a name
   * such as "New Page" when it doesn't exist yet. See `breadcrumbTrail`.
   */
  breadcrumbs: EditorBreadcrumb[];
  /** Shown after the breadcrumbs, eg. that the item is a translation. */
  badge?: ReactNode;
  submitMethod: 'post' | 'patch';
  /** A panel left of the form, to read while editing (eg. a translation's source). */
  asidePanels?: AsidePanels;
  /** Placeholder text per field name (eg. the source values of a translation). */
  fieldPlaceholders?: Record<string, string>;
  /** Where Cancel goes, when not the content itself (eg. a translation's source). */
  cancelHref?: string;
  /**
   * The blocks editor's value when the `main` region is empty, from
   * `getInitialBlocksValue`.
   */
  initialBlocks?: Value;
  /**
   * Where the blocks editor places the cursor, from
   * `config.blocks.initialBlocksFocus`.
   */
  initialBlocksFocus?: string;
}

export default function ContentForm({
  content,
  path,
  schema: typeSchema,
  breadcrumbs,
  badge,
  submitMethod,
  asidePanels,
  fieldPlaceholders,
  cancelHref,
  initialBlocks,
  initialBlocksFocus,
}: ContentFormProps) {
  const { t } = useTranslation();
  // The blocks are edited in the Blocks tab, not as raw JSON fields.
  const schema = useMemo(() => removeBlocksFields(typeSchema), [typeSchema]);
  const fetcher = useFetcher();
  const reportLock = useReportLock();
  const collapsed = useAtomValue(sidebarAtom);
  const toggleSidebar = useToggleSidebar();
  // A type without blocks is edited with its fields only: no blocks editor,
  // and no sidebar, which only shows the settings of the selected block.
  const withBlocks = schemaHasBlocks(typeSchema);
  const [selectedTab, setSelectedTab] = useState<Key>(
    withBlocks ? 'blocks' : 'content',
  );
  const [selectedFieldset, setSelectedFieldset] = useState<Key>(
    () =>
      schema.fieldsets.find((fieldset) => fieldset.fields.length > 0)?.id ??
      'default',
  );
  // Without a `cancelHref`, Cancel goes back to the edited object or, on
  // add, to the container: a new object has no `@id` yet.
  const cancelTarget = cancelHref ?? (content['@id'] || path);
  const validators = useMemo(
    () => buildSchemaValidators<Content>(schema, { t }),
    [schema, t],
  );

  // What the form opened with: the page's data may be loaded again meanwhile.
  const [original] = useState(content);
  const overwrite = useRef(false);

  // The form's values are the single source of truth for the content being
  // edited: the fields, the blocks editor and Plate's title binding all read
  // and write them through the form.
  const form = useFormStore<Content>({
    key: content['@id'] ?? 'add',
    initialValues: content,
    validators,
    onSubmit: (values) => {
      // An edit sends only the fields that changed, so it does not write back
      // the others, which someone else may have changed meanwhile. The backend
      // replaces a field as a whole, so `blocks` goes with all its blocks.
      // With the values that they had, the action finds out if someone else
      // changed the same ones.
      const changes = form.getChangedValues() as Record<string, unknown>;
      const data =
        submitMethod === 'post'
          ? values
          : overwrite.current
            ? changes
            : withOriginal(changes, { ...original });
      fetcher.submit(data as unknown as SubmitTarget, {
        method: submitMethod,
        encType: 'application/json',
      });
    },
  });

  // Shows the fields with errors: they are in the Content tab.
  const showErrors = useCallback(
    (errors: Record<string, unknown>) => {
      const field = firstInvalidField(schema, errors);
      if (!field) return;
      setSelectedTab('content');
      // The field may be in another fieldset's tab, which can't take focus.
      const name = field.split('.')[0];
      const fieldset = schema.fieldsets.find((candidate) =>
        candidate.fields.includes(name),
      );
      if (fieldset) setSelectedFieldset(fieldset.id);
      focusField(field);
    },
    [schema],
  );

  const save = async ({ force = false } = {}) => {
    overwrite.current = force;
    const result = await form.submit();
    overwrite.current = false;
    if (!result.ok) showErrors(result.errors);
  };

  // The action saved nothing, because someone else changed the same fields.
  const conflict = (fetcher.data as { changed?: SaveConflict } | undefined)
    ?.changed;
  const [answered, setAnswered] = useState<SaveConflict>();

  // The save action returns the server's validation errors, by field, or an
  // `error` message that belongs to no field (eg. a conflict), or `locked`
  // when someone else has locked the item. When the session is over, the form
  // keeps its values: they can be saved after logging in again in another tab.
  useEffect(() => {
    const { errors, error, locked, sessionEnded } = (fetcher.data ?? {}) as {
      errors?: Record<string, string[]>;
      error?: string;
      locked?: boolean;
      sessionEnded?: boolean;
    };
    if (locked) {
      config.getUtility({ name: 'show', type: 'toast' }).method({
        title: t('cmsui.saveFailed'),
        description: t('cmsui.lock.saveRefused'),
        className: 'error',
      });
      reportLock();
    }
    if (sessionEnded) {
      config.getUtility({ name: 'show', type: 'toast' }).method({
        title: t('cmsui.saveFailed'),
        description: t('cmsui.sessionEnded.description'),
        className: 'error',
        action: {
          label: t('cmsui.sessionEnded.login'),
          onAction: () => window.open('/login', '_blank'),
        },
      });
    }
    if (error) {
      config.getUtility({ name: 'show', type: 'toast' }).method({
        title: t('cmsui.saveFailed'),
        description: error,
        className: 'error',
      });
    }
    if (!errors) return;
    form.setServerErrors(errors);
    showErrors(errors);
  }, [fetcher.data, form, reportLock, showErrors, t]);

  // Non-reserved schema keys reach the widget, so a placeholder set on the
  // field's schema property is rendered by any widget that supports it.
  const fieldsSchema = useMemo(
    () =>
      fieldPlaceholders
        ? {
            ...schema,
            properties: Object.fromEntries(
              Object.entries(schema.properties).map(([name, property]) => [
                name,
                fieldPlaceholders[name]
                  ? { ...property, placeholder: fieldPlaceholders[name] }
                  : property,
              ]),
            ),
          }
        : schema,
    [schema, fieldPlaceholders],
  );

  const fieldsetsForm = (
    <form>
      <SchemaFieldsets
        schema={fieldsSchema}
        layout="tabs"
        selectedKey={selectedFieldset}
        onSelectionChange={setSelectedFieldset}
      />
    </form>
  );

  const asideContent =
    typeof asidePanels?.content === 'function'
      ? asidePanels.content(String(selectedFieldset))
      : asidePanels?.content;

  const withAside = (panel: ReactNode, body: ReactNode) =>
    asidePanels ? (
      <div
        className={`
          grid grid-cols-1 gap-6 pt-4
          lg:grid-cols-2
        `}
      >
        <AsidePanel label={asidePanels.label} header={asidePanels.header}>
          {panel}
        </AsidePanel>
        <div className="flex min-w-0 flex-col">{body}</div>
      </div>
    ) : (
      body
    );

  return (
    <FormProvider form={form}>
      <WidgetContextProvider
        mode={submitMethod === 'post' ? 'add' : 'edit'}
        path={path}
      >
        <div
          id="main"
          className={clsx(
            `
              grid grid-rows-[minmax(100vh,auto)] transition-[grid-template-columns] duration-200
              ease-linear
              max-md:grid-cols-[minmax(0,1fr)]
            `,
            {
              // The sidebar's width (Sidebar).
              'grid-cols-[minmax(0,1fr)_360px]': withBlocks && !collapsed,
              'grid-cols-[minmax(0,1fr)_0px]': withBlocks && collapsed,
              'grid-cols-[minmax(0,1fr)]': !withBlocks,
            },
          )}
        >
          <main className="mx-4 pt-8">
            {withBlocks ? (
              <Tabs
                selectedKey={selectedTab}
                onSelectionChange={setSelectedTab}
              >
                {/* The edit header: the breadcrumbs, and the mode switch, which
                  spans the width under them on narrow screens. */}
                <div className="flex flex-wrap items-center justify-between gap-4 px-3">
                  <EditorBreadcrumbs items={breadcrumbs} badge={badge} />
                  <TabList
                    variant="segmented"
                    aria-label={t('cmsui.blocksEditor.modeLabel')}
                    className="max-md:w-full max-md:*:flex-1"
                  >
                    <Tab id="blocks">
                      <Thumbnails aria-hidden className="size-5" />
                      {t('cmsui.blocksEditor.blocksTab')}
                    </Tab>
                    <Tab id="content">
                      <Properties aria-hidden className="size-5" />
                      {t('cmsui.blocksEditor.contentTab')}
                    </Tab>
                  </TabList>
                </div>
                <TabPanel id="blocks" className="p-3">
                  {withAside(
                    asidePanels?.blocks,
                    <BlocksEditor
                      initialValue={initialBlocks}
                      initialBlocksFocus={initialBlocksFocus}
                    />,
                  )}
                </TabPanel>
                <TabPanel id="content" className="p-3">
                  {/* In the Blocks view, the title block is the page's title. */}
                  <LiveTitle
                    fallback={breadcrumbs[breadcrumbs.length - 1]?.title}
                  />
                  {withAside(asideContent, fieldsetsForm)}
                </TabPanel>
              </Tabs>
            ) : (
              <>
                <div className="flex flex-wrap items-center gap-4 px-3">
                  <EditorBreadcrumbs items={breadcrumbs} badge={badge} />
                </div>
                <div className="p-3">
                  <LiveTitle
                    fallback={breadcrumbs[breadcrumbs.length - 1]?.title}
                  />
                  {withAside(asideContent, fieldsetsForm)}
                </div>
              </>
            )}
            <Plug pluggable="toolbar-top" id="edit-save-button">
              <button
                aria-label={t('cmsui.save')}
                type="submit"
                onClick={() => save()}
                className="primary"
              >
                <Checkbox />
              </button>
            </Plug>
            <Plug
              pluggable="toolbar-top"
              id="button-cancel"
              dependencies={[cancelTarget] as any}
            >
              <Link aria-label={t('cmsui.cancel')} href={cancelTarget}>
                <Close />
              </Link>
            </Plug>
            {withBlocks && (
              <Plug pluggable="toolbar-bottom" id="button-settings">
                <button
                  aria-label={t('cmsui.toolbar.settings')}
                  onClick={toggleSidebar}
                >
                  <Settings />
                </button>
              </Plug>
            )}
          </main>
          {withBlocks && <Sidebar />}
        </div>
        <SaveConflictDialog
          conflict={conflict && conflict !== answered ? conflict : null}
          onCancel={() => setAnswered(conflict)}
          onSaveAnyway={() => {
            setAnswered(conflict);
            void save({ force: true });
          }}
        />
      </WidgetContextProvider>
    </FormProvider>
  );
}

/** The title the editor is typing, as the Metadata view's heading. */
function LiveTitle({ fallback }: { fallback?: string }) {
  const title = useFieldValue<string>('title');
  return (
    <h1 className="mt-2 mb-2 px-0.5 text-2xl font-bold">
      {title?.trim() || fallback}
    </h1>
  );
}
