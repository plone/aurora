import clsx from 'clsx';
import type { ViewWidgetProps } from '../../../helpers/viewWidgets';
import { renderText } from '../utils';

/**
 * A password, hidden.
 */
export const PasswordViewWidget = ({
  value,
  children,
  className,
}: ViewWidgetProps<string>) =>
  value ? (
    <span className={clsx(className, 'password', 'widget')}>
      {renderText(children, '********')}
    </span>
  ) : null;
