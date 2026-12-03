import { RouterContextProvider, type LoaderFunctionArgs } from 'react-router';
import { useTranslation } from 'react-i18next';
import { requireAuthCookie } from '@plone/react-router';
import { UndoControlPanel } from '@plone/controlpanels';
import { Container, Link } from '@plone/quanta';
import { Plug } from '@plone/layout/components/Pluggable';
import Back from '@plone/icons/svg/arrow-left.svg?react';
import UndoProviders from '../components/Undo/UndoProviders';

export async function loader({
  request,
}: LoaderFunctionArgs<RouterContextProvider>) {
  await requireAuthCookie(request);
  return null;
}

/**
 * The Undo control panel, `/@@controlpanel/undo`. The screen comes from
 * `@plone/controlpanels`, which also runs in Volto.
 */
export default function UndoControlPanelRoute() {
  const { t } = useTranslation();

  return (
    <main className="route-undo">
      <Plug pluggable="toolbar-top" id="button-back">
        <Link aria-label="back" href="/@@controlpanel">
          <Back />
        </Link>
      </Plug>
      <Container
        width="default"
        className={`
          route-controlpanel flex flex-col gap-1 px-4 pt-6 pb-16
          md:px-12 md:pt-12
        `}
      >
        <Link
          href="/@@controlpanel"
          className={`
            self-start text-[13px] font-medium text-quanta-sapphire no-underline
            hover:text-quanta-royal
          `}
        >
          {t('cmsui.siteSetup')}
        </Link>
        <UndoProviders>
          <UndoControlPanel />
        </UndoProviders>
      </Container>
    </main>
  );
}
