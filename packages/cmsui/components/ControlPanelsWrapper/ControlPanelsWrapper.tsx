import { useCallback, type ReactNode } from 'react';
import { useBlocker, useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import {
  ControlPanelsProvider,
  type Notify,
  type PlugComponent,
  type UseBlocker,
} from '@plone/controlpanels';
import { Plug, Pluggable } from '@plone/layout/components/Pluggable';
import { Container, Link } from '@plone/quanta';
import config from '@plone/registry';
import { ArrowleftIcon } from '@plone/icons';

/** React Router's blocker, in the shape the control panels expect. */
const useRouterBlocker: UseBlocker = (shouldBlock) => {
  const blocker = useBlocker(({ nextLocation }) =>
    shouldBlock(nextLocation.pathname),
  );
  return {
    isBlocked: blocker.state === 'blocked',
    proceed: () => blocker.proceed?.(),
    cancel: () => blocker.reset?.(),
  };
};

/** The toolbar's pluggables, for the plugs of the control panels. */
// Plug is JavaScript: its inferred props don't take a readonly list.
const AppPlug = Plug as unknown as PlugComponent;

/**
 * Connects the screens of `@plone/controlpanels` to Aurora: React Router for
 * navigation, i18next for translations, and the toast queue for
 * notifications, and frames the page with `ControlPanelLayout`. Each control
 * panel adds its driver inside.
 */
export default function ControlPanelsWrapper({
  title,
  description,
  tTitle,
  tDescription,
  children,
  siteSetupHref = '/@@controlpanel',
}: {
  title?: string | ReactNode;
  description?: string | ReactNode;
  tTitle?: string;
  tDescription?: string;
  children: ReactNode;
  siteSetupHref?: string;
}) {
  const { t } = useTranslation();
  const navigate = useNavigate();

  const notify = useCallback<Notify>(({ title, description, variant }) => {
    config.getUtility({ name: 'show', type: 'toast' }).method({
      title,
      description,
      className: variant === 'error' ? 'error' : undefined,
    });
  }, []);

  const _title = tTitle ? t(tTitle) : title;
  const _description = tDescription ? t(tDescription) : description;

  return (
    <ControlPanelsProvider
      navigate={navigate}
      t={t}
      notify={notify}
      useBlocker={useRouterBlocker}
      Plug={AppPlug}
    >
      <Plug pluggable="toolbar-top" id="button-back">
        <Link
          aria-label={t('controlpanels.back', 'Back')}
          href={siteSetupHref}
          className="secondary"
        >
          <ArrowleftIcon />
        </Link>
      </Plug>

      <Container
        width="default"
        className={`
          route-controlpanel flex flex-col gap-1 px-4 pt-6 pb-16
          md:px-12 md:pt-12
        `}
      >
        <header className="mb-8 flex flex-col gap-1">
          <Link
            href={siteSetupHref}
            className={`
              self-start text-[13px] font-medium text-quanta-sapphire no-underline
              hover:text-quanta-royal
            `}
          >
            {t('controlpanels.siteSetup', 'Site setup')}
          </Link>
          <div className="flex flex-row items-start gap-2">
            {(_title || _description) && (
              <div className="flex flex-col gap-1">
                {_title && (
                  <h1
                    className={`
                      documentFirstHeading text-[28px] leading-[34px] font-bold text-quanta-denim
                    `}
                  >
                    {_title}
                  </h1>
                )}
                {_description && (
                  <p className="text-sm text-quanta-iron">{_description}</p>
                )}
              </div>
            )}
            <Pluggable name="control-panel-top-actions" />
          </div>
        </header>

        {children}
      </Container>
    </ControlPanelsProvider>
  );
}
