import clsx from 'clsx';
import type { ViewWidgetProps } from '../../../helpers/viewWidgets';
import { renderText } from '../utils';

/**
 * Plain text, with its line breaks. The default view widget.
 */
export const TextViewWidget = ({
  value,
  children,
  className,
}: ViewWidgetProps<string>) =>
  value ? (
    <span
      className={clsx(className, 'text', 'widget')}
      style={{ whiteSpace: 'pre-wrap' }}
    >
      {renderText(children, value)}
    </span>
  ) : null;
