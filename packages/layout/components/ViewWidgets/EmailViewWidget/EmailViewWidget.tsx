import clsx from 'clsx';
import type { ViewWidgetProps } from '../../../helpers/viewWidgets';
import { WidgetLink, renderText } from '../utils';

/**
 * An email address, as a link to write to it.
 */
export const EmailViewWidget = ({
  value,
  children,
  className,
}: ViewWidgetProps<string>) =>
  value ? (
    <WidgetLink
      href={`mailto:${value}`}
      className={clsx(className, 'email', 'widget')}
    >
      {renderText(children, value)}
    </WidgetLink>
  ) : null;
