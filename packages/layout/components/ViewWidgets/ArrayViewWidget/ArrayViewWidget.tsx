import clsx from 'clsx';
import type { ViewWidgetProps } from '../../../helpers/viewWidgets';
import { renderText, termText } from '../utils';
import type { Term } from '../utils';

/**
 * A list of values or of vocabulary terms, separated by commas.
 */
export const ArrayViewWidget = ({
  value,
  children,
  className,
}: ViewWidgetProps<Term[]>) =>
  Array.isArray(value) && value.length > 0 ? (
    <span className={clsx(className, 'array', 'widget')}>
      {value.map((item, index) => (
        <span key={`${termText(item)}-${index}`}>
          {index ? ', ' : ''}
          {renderText(children, termText(item))}
        </span>
      ))}
    </span>
  ) : null;
