import clsx from 'clsx';
import type { ViewWidgetProps } from '../../../helpers/viewWidgets';
import { renderText } from '../utils';

/**
 * Plain text, with its line breaks. The default view widget, so numbers, such
 * as the value of an Int or Float field, show with it too: `0` included.
 */
export const TextViewWidget = ({
  value,
  children,
  className,
}: ViewWidgetProps<string | number>) =>
  value != null && value !== '' ? (
    <span
      className={clsx(className, 'text', 'widget')}
      style={{ whiteSpace: 'pre-wrap' }}
    >
      {renderText(children, value)}
    </span>
  ) : null;
