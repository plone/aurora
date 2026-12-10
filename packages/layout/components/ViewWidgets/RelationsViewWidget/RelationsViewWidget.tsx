import clsx from 'clsx';
import type { ViewWidgetProps } from '../../../helpers/viewWidgets';
import type { RelationValue } from '../utils';
import { RelationViewWidget } from '../RelationViewWidget/RelationViewWidget';

/**
 * Related items, as a list of links.
 */
export const RelationsViewWidget = ({
  value,
  children,
  className,
}: ViewWidgetProps<RelationValue[]>) =>
  Array.isArray(value) && value.length > 0 ? (
    <ul className={clsx(className, 'relations', 'widget')}>
      {value.filter(Boolean).map((item, index) => (
        <li key={item['@id'] ?? index}>
          <RelationViewWidget value={item}>{children}</RelationViewWidget>
        </li>
      ))}
    </ul>
  ) : null;
