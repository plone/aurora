import type { Value } from '@plone/plate/components/editor';
import type { Content } from '@plone/types';
import { useTranslation } from 'react-i18next';
import { schemaHasBlocks, withTitle } from '../BlockEditor/initialBlocks';
import ContentForm, { type Schema } from '../ContentForm/ContentForm';
import {
  breadcrumbTrail,
  type BreadcrumbsData,
} from '../ContentForm/EditorBreadcrumbs';

export interface AddFormProps {
  /** The `@type` of the new item. */
  type: string;
  /** The schema of the type. */
  schema: Schema;
  /** The container the new item is added to. */
  path: string;
  /** The container's trail: the new item goes at its end. */
  breadcrumbs?: BreadcrumbsData;
  /** The blocks editor's value, from `getInitialBlocksValue`. */
  initialBlocks?: Value;
  /** Where the blocks editor places the cursor, from `config.blocks.initialBlocksFocus`. */
  initialBlocksFocus?: string;
  /**
   * Field values the new item starts with, by field name, eg. fetched by a
   * form registered for the type. Their `title` also fills an empty title
   * node of `initialBlocks`.
   */
  initialValues?: Record<string, unknown>;
}

/**
 * The form that adds an item of `type` to the container at `path`, with the
 * data of the `add` route's loader.
 */
export default function AddForm({
  type,
  schema,
  path,
  breadcrumbs,
  initialBlocks,
  initialBlocksFocus,
  initialValues,
}: AddFormProps) {
  const { t } = useTranslation();

  // A type without blocks gets no blocks fields.
  const emptyContent = {
    title: '',
    ...(schemaHasBlocks(schema)
      ? { blocks: {}, blocks_layout: { items: [] } }
      : {}),
    ...initialValues,
    '@type': type,
  } as unknown as Content;
  const title =
    typeof initialValues?.title === 'string' ? initialValues.title : '';

  return (
    <ContentForm
      // Remount the form, and with it its store, when adding in another
      // container or another type.
      key={`${path}?type=${type}`}
      content={emptyContent}
      path={path}
      schema={schema}
      breadcrumbs={[
        ...breadcrumbTrail(breadcrumbs, t('cmsui.editor.home')),
        { '@id': '', title: t('cmsui.editor.newItem', { type: schema.title }) },
      ]}
      submitMethod="post"
      initialBlocks={
        initialBlocks && title ? withTitle(initialBlocks, title) : initialBlocks
      }
      initialBlocksFocus={initialBlocksFocus}
    />
  );
}
