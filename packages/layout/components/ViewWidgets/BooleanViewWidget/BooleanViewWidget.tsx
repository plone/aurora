import clsx from 'clsx';
import { useTranslation } from 'react-i18next';
import type { ViewWidgetProps } from '../../../helpers/viewWidgets';
import { renderText } from '../utils';

/**
 * A yes or no value.
 */
export const BooleanViewWidget = ({
  value,
  children,
  className,
}: ViewWidgetProps<boolean>) => {
  const { t } = useTranslation();
  if (typeof value !== 'boolean') return null;
  const text = value ? t('layout.widgets.yes') : t('layout.widgets.no');
  return (
    <span className={clsx(className, 'boolean', 'widget')}>
      {renderText(children, text)}
    </span>
  );
};
