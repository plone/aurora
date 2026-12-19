import {
  useLoaderData,
  type LinksFunction,
  type LoaderFunctionArgs,
  type RouterContextProvider,
} from 'react-router';
import { ploneClientContext } from '@plone/react-router/context';
import { requireAuthCookie } from '@plone/react-router';
import { ContentTypesList, toCapabilities } from '@plone/controlpanels';
import toastStylesheet from '@plone/components/src/styles/basic/Toast.css?url';

import ContentTypesProviders from '../components/ContentTypes/ContentTypesProviders';
import { contentTypesBackend } from '../helpers/contentTypesBackend';
import { CONTENT_TYPES_PATH } from '../helpers/contentTypesPath';

export const links: LinksFunction = () => [
  { rel: 'stylesheet', href: toastStylesheet },
];

export async function loader({
  request,
  context,
}: LoaderFunctionArgs<RouterContextProvider>) {
  await requireAuthCookie(request);
  const backend = await contentTypesBackend(context.get(ploneClientContext));
  return { capabilities: toCapabilities(backend) };
}

/**
 * The content types control panel, `/@@controlpanel/content-types`. The
 * screens come from `@plone/controlpanels`, which also runs in Volto.
 */
export default function ContentTypes() {
  const { capabilities } = useLoaderData<typeof loader>();
  return (
    <main>
      <ContentTypesProviders
        capabilities={capabilities}
        tTitle="controlpanels.contentTypes.title"
        tDescription="controlpanels.contentTypes.description"
      >
        <ContentTypesList basePath={CONTENT_TYPES_PATH} />
      </ContentTypesProviders>
    </main>
  );
}
