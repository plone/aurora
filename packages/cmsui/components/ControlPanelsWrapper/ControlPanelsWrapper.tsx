import { useCallback, type ReactNode } from 'react';
import { useBlocker, useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import {
  ControlPanelsProvider,
  type Notify,
  type UseBlocker,
} from '@plone/controlpanels';
import config from '@plone/registry';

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

/**
 * Connects the screens of `@plone/controlpanels` to Aurora: React Router for
 * navigation, i18next for translations, and the toast queue for
 * notifications. Each control panel adds its driver inside.
 */
export default function ControlPanelsWrapper({
  children,
}: {
  children: ReactNode;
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

  return (
    <ControlPanelsProvider
      navigate={navigate}
      t={t}
      notify={notify}
      useBlocker={useRouterBlocker}
    >
      {children}
    </ControlPanelsProvider>
  );
}
