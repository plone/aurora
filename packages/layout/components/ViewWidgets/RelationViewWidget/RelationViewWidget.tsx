import clsx from 'clsx';
import type { ViewWidgetProps } from '../../../helpers/viewWidgets';
import { WidgetLink, renderText, termText } from '../utils';
import type { RelationValue } from '../utils';

/**
 * A related item, as a link to it.
 */
export const RelationViewWidget = ({
  value,
  children,
  className,
}: ViewWidgetProps<RelationValue>) => {
  if (!value) return null;
  return (
    <WidgetLink
      href={value['@id'] || '#'}
      title={value.description || ''}
      className={clsx(
        className,
        'relation',
        'widget',
        value['@type'],
        value.review_state,
      )}
    >
      {renderText(children, termText(value))}
    </WidgetLink>
  );
};
