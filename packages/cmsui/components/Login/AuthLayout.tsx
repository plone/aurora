import type { ReactNode } from 'react';
import { useLocation } from 'react-router';
import type { Content } from '@plone/types';
import { Link } from '@plone/quanta';
import CloseSVG from '@plone/icons/svg/close.svg?react';
import SlotRenderer from '@plone/layout/slots/SlotRenderer';
import { useTranslation } from 'react-i18next';

/**
 * The page frame of the login, registration and password reset views: the
 * link back to the site, the centered column, and the `loginHero` slot.
 */
const AuthLayout = ({
  content,
  children,
}: {
  content: Content;
  children: ReactNode;
}) => {
  const location = useLocation();
  const { t } = useTranslation();

  return (
    <main
      className={`
        grid min-h-screen
        lg:has-[>*:nth-child(2)]:grid-cols-[minmax(50%,1fr)_auto]
      `}
    >
      <div className="flex h-full flex-col justify-center p-15">
        <div className="relative flex h-full flex-1 flex-col items-center justify-center">
          <Link
            className="absolute top-0 right-0"
            variant="icon"
            accent
            size="L"
            href="/"
            aria-label={t('cmsui.auth.returnToHome')}
            asButton
          >
            <CloseSVG />
          </Link>
          {children}
        </div>
      </div>
      <div
        className={`
          hidden
          lg:block
        `}
      >
        <SlotRenderer name="loginHero" content={content} location={location} />
      </div>
    </main>
  );
};

export default AuthLayout;
