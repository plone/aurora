import clsx from 'clsx';
import type { ViewWidgetProps } from '../../../helpers/viewWidgets';
import { renderText } from '../utils';

/**
 * The summary of the content.
 */
export const DescriptionViewWidget = ({
  value,
  children,
  className,
}: ViewWidgetProps<string>) =>
  value ? (
    <p
      className={clsx(
        className,
        'description',
        'widget',
        'documentDescription',
      )}
    >
      {renderText(children, value)}
    </p>
  ) : null;
