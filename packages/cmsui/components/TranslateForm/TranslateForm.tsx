import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { createStore, Provider } from 'jotai';
import { hasBlocksData, langmap } from '@plone/helpers';
import RenderBlocks from '@plone/layout/blocks/RenderBlocks';
import { getViewWidget } from '@plone/layout/helpers/viewWidgets';
import { MAIN_REGION } from '@plone/plate/constants';
import { Badge, Link } from '@plone/quanta';
import type { Content } from '@plone/types';
import { sidebarAtom } from '../Sidebar/Sidebar';
import { contentLanguage, type PlateNode } from '../../helpers/translations';
import ContentForm, { type Schema } from '../ContentForm/ContentForm';
import {
  breadcrumbTrail,
  type BreadcrumbsData,
} from '../ContentForm/EditorBreadcrumbs';

export interface TranslateFormProps {
  /** The item being translated. */
  source: Content;
  /** The schema of the source's type. */
  schema: Schema;
  /** The translation's starting values: the source's blocks, emptied. */
  initial: Content;
  /** The language code of the translation. */
  targetLanguage: string;
  /** The language root the translation is added to. */
  targetRoot: string;
  /** The trail of the language root. */
  breadcrumbs?: BreadcrumbsData;
}

/**
 * The form that adds a translation of `source` to `targetRoot`, with the
 * source alongside, from the data of the `translate` route's loader.
 */
export default function TranslateForm({
  source,
  schema,
  initial,
  targetLanguage,
  targetRoot,
  breadcrumbs,
}: TranslateFormProps) {
  const { t } = useTranslation();

  // The source and the form need the width: here, and only here, the sidebar
  // starts closed.
  const [store] = useState(() => {
    const store = createStore();
    store.set(sidebarAtom, true);
    return store;
  });

  const sourceLanguage = languageName(contentLanguage(source));

  const fieldPlaceholders = useMemo(() => {
    const placeholders: Record<string, string> = {};
    for (const [field, value] of Object.entries(source)) {
      if (typeof value === 'string' && value && field in schema.properties) {
        placeholders[field] = value;
      }
    }
    return placeholders;
  }, [source, schema]);

  return (
    <Provider store={store}>
      <ContentForm
        // A new form store for each source and target language.
        key={`${source['@id']}?language=${targetLanguage}`}
        content={initial}
        path={targetRoot}
        cancelHref={source['@id']}
        schema={schema}
        fieldPlaceholders={fieldPlaceholders}
        asidePanels={{
          label: t('cmsui.translate.source'),
          header: (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
              <span className="font-medium text-quanta-denim">
                {t('cmsui.translate.source')}
              </span>
              {sourceLanguage && <Badge>{sourceLanguage}</Badge>}
              <Link href={source['@id']} target="_blank" rel="noreferrer">
                {t('cmsui.translate.view_source')}
              </Link>
            </div>
          ),
          blocks: (
            // The content root, as the editor's: the theme styles the source
            // as it styles the translation next to it.
            <div className="content-area" lang={contentLanguage(source)}>
              {hasVisibleSourceBlocks(source) ? (
                <RenderBlocks content={source} />
              ) : (
                <>
                  <h2>{source.title}</h2>
                  {source.description && <p>{source.description}</p>}
                </>
              )}
            </div>
          ),
          content: (fieldset) => (
            <SourceFields source={source} schema={schema} fieldset={fieldset} />
          ),
        }}
        breadcrumbs={[
          ...breadcrumbTrail(breadcrumbs, t('cmsui.editor.home')),
          {
            '@id': '',
            title: t('cmsui.translate.translationOf', {
              title: source.title,
              interpolation: { escapeValue: false },
            }),
          },
        ]}
        badge={
          <Badge>
            {t('cmsui.translate.translatingTo', {
              language: languageName(targetLanguage),
            })}
          </Badge>
        }
        submitMethod="post"
      />
    </Provider>
  );
}

const languageName = (code: string) => langmap[code]?.nativeName ?? code;

// The blocks have their own tab, and a change note is about one version.
const EXCLUDED_FIELDS = ['blocks', 'blocks_layout', 'changeNote'];

const isEmpty = (value: unknown) =>
  value == null || value === '' || (Array.isArray(value) && !value.length);

// The view widgets leave their look to the theme of the site: here, tags are
// Quanta labels.
const fieldValue = `
  wrap-break-word text-quanta-space
  [&_.token]:flex [&_.token]:flex-wrap [&_.token]:gap-1.5
  [&_.token>.label]:rounded-full [&_.token>.label]:bg-quanta-snow [&_.token>.label]:px-2.5
  [&_.token>.label]:py-0.5
`;

/** The values of the source's fields, in the fieldset that the form shows. */
function SourceFields({
  source,
  schema,
  fieldset,
}: {
  source: Content;
  schema: Schema;
  fieldset: string;
}) {
  const { t } = useTranslation();
  const fields = (
    schema.fieldsets.find(({ id }) => id === fieldset)?.fields ?? []
  ).filter(
    (name) =>
      !EXCLUDED_FIELDS.includes(name) &&
      !isEmpty(source[name as keyof Content]),
  );

  if (!fields.length) {
    return (
      <p className="text-sm text-quanta-pigeon">
        {t('cmsui.translate.noValues')}
      </p>
    );
  }

  return (
    <dl className="flex flex-col gap-6 text-sm">
      {fields.map((name) => {
        const value = source[name as keyof Content];
        const property = schema.properties[name];
        // The view widgets of the title and the summary render the headings of
        // a page. Here they are values like the others.
        const Widget =
          typeof value === 'string' && ['title', 'description'].includes(name)
            ? undefined
            : getViewWidget({ ...property, id: name });
        return (
          <div key={name}>
            <dt className="mb-1 text-xs font-medium text-quanta-pigeon">
              {property?.title ?? name}
            </dt>
            <dd className={fieldValue}>
              {Widget ? <Widget value={value} /> : String(value)}
            </dd>
          </div>
        );
      })}
    </dl>
  );
}

function hasVisibleNodes(nodes: unknown): boolean {
  if (!Array.isArray(nodes)) return false;
  return nodes.some((node) => {
    if (!node || typeof node !== 'object') return false;
    const plateNode = node as PlateNode;
    if (typeof plateNode.text === 'string' && plateNode.text.trim())
      return true;
    if (typeof plateNode['@type'] === 'string') return true;
    return hasVisibleNodes(plateNode.children);
  });
}

// The middleware migrates all content to a `main` region, even empty one,
// so block presence alone proves nothing.
function hasVisibleSourceBlocks(source: Content): boolean {
  const blocks = (source.blocks ?? {}) as Record<
    string,
    { value?: unknown } | undefined
  >;
  const main = blocks[MAIN_REGION];
  if (main) return hasVisibleNodes(main.value);
  return hasBlocksData(source) && Object.keys(blocks).length > 0;
}
