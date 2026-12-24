import { Link, Button } from '@plone/quanta';
import type { SlotComponentProps } from '@plone/layout/slots/SlotRenderer';
import ArrowRightSVG from '@plone/icons/svg/arrow-right.svg?react';
import { useTranslation } from 'react-i18next';

const LoginActions = ({ content }: SlotComponentProps) => {
  const { t } = useTranslation();

  // Plone offers the "join" action only while visitors can register. Without
  // the actions of the backend, the registration page itself tells them.
  const userActions = content?.['@components']?.actions?.user;
  const canRegister =
    !userActions || userActions.some((action) => action.id === 'join');

  return (
    <div className="flex items-center justify-between">
      {canRegister && <Link href="/register">{t('cmsui.auth.signUp')}</Link>}
      <Button
        className="ms-auto"
        variant="primary"
        accent
        size="L"
        type="submit"
        aria-label={t('cmsui.auth.signIn')}
      >
        <ArrowRightSVG />
      </Button>
    </div>
  );
};

export default LoginActions;
