import clsx from 'clsx';
import type { ViewWidgetProps } from '../../../helpers/viewWidgets';
import { renderText } from '../utils';

/**
 * The tags of the content. Volto links each one to a search by tag, which
 * the search of Plone Aurora doesn't offer yet: they are labels.
 */
export const TokenViewWidget = ({
  value,
  children,
  className,
}: ViewWidgetProps<string[]>) =>
  Array.isArray(value) && value.length > 0 ? (
    <span className={clsx(className, 'token', 'widget')}>
      {value.map((tag, index) => (
        <span className="label" key={`${tag}-${index}`}>
          {renderText(children, tag)}
        </span>
      ))}
    </span>
  ) : null;
