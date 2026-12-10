import type { ViewWidgetProps } from '../../../helpers/viewWidgets';
import DocumentTitle from '../../DocumentTitle/DocumentTitle';
import { renderText } from '../utils';

/**
 * The title of the content: the page's heading.
 */
export const TitleViewWidget = ({
  value,
  children,
}: ViewWidgetProps<string>) =>
  value ? <DocumentTitle>{renderText(children, value)}</DocumentTitle> : null;
