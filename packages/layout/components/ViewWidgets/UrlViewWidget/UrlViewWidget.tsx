import clsx from 'clsx';
import type { ViewWidgetProps } from '../../../helpers/viewWidgets';
import { WidgetLink, renderText } from '../utils';

/**
 * A URL, as a link to it.
 */
export const UrlViewWidget = ({
  value,
  children,
  className,
}: ViewWidgetProps<string>) =>
  value ? (
    <WidgetLink href={value} className={clsx(className, 'url', 'widget')}>
      {renderText(children, value)}
    </WidgetLink>
  ) : null;
