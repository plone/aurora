import { useTranslation } from 'react-i18next';
import { Link } from '@plone/quanta';
import Back from '@plone/icons/svg/arrow-left.svg?react';

export type ToolbarBackButtonProps = {
  /** The URL the button navigates back to. */
  href: string;
  /** The accessible label of the button. Defaults to "Back". */
  'aria-label'?: string;
  className?: string;
};

/**
 * The back button of the toolbar, to put in the `toolbar-top` pluggable.
 */
export function ToolbarBackButton({
  href,
  'aria-label': ariaLabel,
  className = 'secondary',
}: ToolbarBackButtonProps) {
  const { t } = useTranslation();

  return (
    <Link
      aria-label={ariaLabel ?? t('cmsui.back')}
      href={href}
      className={className}
    >
      <Back />
    </Link>
  );
}

export default ToolbarBackButton;
