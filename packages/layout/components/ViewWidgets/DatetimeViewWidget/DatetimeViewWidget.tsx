import clsx from 'clsx';
import type { ViewWidgetProps } from '../../../helpers/viewWidgets';
import { FormattedDate } from '../utils';

/**
 * A date and a time, in the language of the page: in UTC on the server, and
 * in the visitor's time zone once the page is hydrated (see `FormattedDate`).
 */
export const DatetimeViewWidget = ({
  value,
  children,
  className,
}: ViewWidgetProps<string>) => (
  <FormattedDate
    value={value}
    withTime
    className={clsx(className, 'datetime', 'widget')}
  >
    {children}
  </FormattedDate>
);
