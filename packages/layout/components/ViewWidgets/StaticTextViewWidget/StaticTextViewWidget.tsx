import clsx from 'clsx';
import type { ViewWidgetProps } from '../../../helpers/viewWidgets';

/**
 * Static text of the schema, as HTML.
 */
export const StaticTextViewWidget = ({
  value,
  className,
}: ViewWidgetProps<{ data?: string }>) =>
  value?.data ? (
    <div
      className={clsx(className, 'statictext', 'widget')}
      dangerouslySetInnerHTML={{ __html: value.data }}
    />
  ) : null;
