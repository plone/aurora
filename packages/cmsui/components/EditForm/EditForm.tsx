import type { Value } from '@plone/plate/components/editor';
import type { Content } from '@plone/types';
import { useTranslation } from 'react-i18next';
import ContentForm, { type Schema } from '../ContentForm/ContentForm';
import { breadcrumbTrail } from '../ContentForm/EditorBreadcrumbs';

export interface EditFormProps {
  /** The edited item. */
  content: Content;
  /** The schema of the item's type. */
  schema: Schema;
  /**
   * The blocks editor's value when the item has no document, from
   * `getInitialBlocksValue`.
   */
  initialBlocks?: Value;
}

/** The form that edits `content`, with the data of the `edit` route's loader. */
export default function EditForm({
  content,
  schema,
  initialBlocks,
}: EditFormProps) {
  const { t } = useTranslation();

  return (
    <ContentForm
      // Remount the form, and with it its store, when editing another item.
      key={content['@id']}
      content={content}
      path={content['@id']}
      schema={schema}
      breadcrumbs={breadcrumbTrail(
        content['@components']?.breadcrumbs,
        t('cmsui.editor.home'),
      )}
      submitMethod="patch"
      initialBlocks={initialBlocks}
    />
  );
}
