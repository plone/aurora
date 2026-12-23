import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { hasBlocksData, langmap } from '@plone/helpers';
import RenderBlocks from '@plone/layout/blocks/RenderBlocks';
import { MAIN_REGION } from '@plone/plate/constants';
import type { Content } from '@plone/types';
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

  const sourceLanguage = contentLanguage(source) || '—';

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
    <ContentForm
      // A new form store for each source and target language.
      key={`${source['@id']}?language=${targetLanguage}`}
      content={initial}
      path={targetRoot}
      cancelHref={source['@id']}
      schema={schema}
      fieldPlaceholders={fieldPlaceholders}
      asidePanels={{
        header: (
          <p className="text-quanta-graphite text-sm font-bold uppercase">
            {t('cmsui.translate.source')} ({sourceLanguage}) —{' '}
            <a
              href={source['@id']}
              className="text-quanta-sapphire normal-case"
              target="_blank"
              rel="noreferrer"
            >
              {t('cmsui.translate.view_source')}
            </a>
          </p>
        ),
        blocks: hasVisibleSourceBlocks(source) ? (
          <RenderBlocks content={source} />
        ) : (
          <>
            <h2 className="text-2xl font-bold">{source.title}</h2>
            {source.description && (
              <p className="text-quanta-graphite mt-2">{source.description}</p>
            )}
          </>
        ),
        content: (
          <dl>
            {schema.fieldsets.flatMap((fieldset) =>
              fieldset.fields
                .filter(
                  (field) =>
                    !['blocks', 'blocks_layout', 'changeNote'].includes(
                      field,
                    ) && formatValue(source[field as keyof Content]),
                )
                .map((field) => (
                  <div key={field} className="mb-3">
                    <dt className="text-quanta-graphite text-sm font-bold">
                      {schema.properties[field]?.title ?? field}
                    </dt>
                    <dd>{formatValue(source[field as keyof Content])}</dd>
                  </div>
                )),
            )}
          </dl>
        ),
      }}
      breadcrumbs={[
        ...breadcrumbTrail(breadcrumbs, t('cmsui.editor.home')),
        { '@id': '', title: t('cmsui.editor.newItem', { type: schema.title }) },
      ]}
      badge={
        <span
          className={`
            rounded-full bg-quanta-arctic px-2.5 py-0.5 text-xs font-medium text-quanta-royal
          `}
        >
          {t('cmsui.translate.translatingTo', {
            language: langmap[targetLanguage]?.nativeName ?? targetLanguage,
          })}
        </span>
      }
      submitMethod="post"
    />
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

function formatValue(value: unknown): string {
  if (value == null || value === '') return '';
  if (typeof value === 'boolean') return value ? '✓' : '';
  if (Array.isArray(value)) {
    return value
      .map((item) => formatValue(item))
      .filter(Boolean)
      .join(', ');
  }
  if (typeof value === 'object') {
    const record = value as Record<string, unknown>;
    return String(record.title ?? record.token ?? '');
  }
  return String(value);
}
