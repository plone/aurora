import clsx from 'clsx';
import type { ViewWidgetProps } from '../../../helpers/viewWidgets';

/**
 * Rich text, as the backend gives it: Plone filters the HTML of a rich text
 * field on output (`text/x-html-safe`).
 */
export const RichTextViewWidget = ({
  value,
  className,
}: ViewWidgetProps<{ data?: string }>) =>
  value?.data ? (
    <div
      className={clsx(className, 'richtext', 'widget')}
      dangerouslySetInnerHTML={{ __html: value.data }}
    />
  ) : null;
