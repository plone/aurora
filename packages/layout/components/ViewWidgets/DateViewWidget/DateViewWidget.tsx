import clsx from 'clsx';
import type { ViewWidgetProps } from '../../../helpers/viewWidgets';
import { FormattedDate } from '../utils';

/**
 * A date, in the language of the page. The date of a date and time is in UTC
 * on the server, and in the visitor's time zone once the page is hydrated
 * (see `FormattedDate`).
 */
export const DateViewWidget = ({
  value,
  children,
  className,
}: ViewWidgetProps<string>) => (
  <FormattedDate
    value={value}
    withTime={false}
    className={clsx(className, 'date', 'widget')}
  >
    {children}
  </FormattedDate>
);
