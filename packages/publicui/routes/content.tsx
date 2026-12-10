import {
  RouterContextProvider,
  useLoaderData,
  useLocation,
  type LoaderFunctionArgs,
} from 'react-router';
import { flattenToAppURL } from '@plone/helpers';
import SlotRenderer from '@plone/layout/slots/SlotRenderer';
import { showsContentFields } from '@plone/layout/helpers/contentView';
import type { ContentSchema } from '@plone/layout/views/DefaultView';
import {
  ploneClientContext,
  ploneContentContext,
  ploneUserContext,
} from '@plone/react-router/context';

export async function loader({
  context,
}: LoaderFunctionArgs<RouterContextProvider>) {
  const content = context.get(ploneContentContext);
  // The default view shows the fields of a content without blocks, with the
  // schema of its content type. Without it, the view shows the title only.
  // The backend gives the schema to logged-in users only: an anonymous
  // visitor's request would be refused, so it isn't made.
  if (!showsContentFields(content) || !context.get(ploneUserContext)) {
    return { content };
  }

  const cli = context.get(ploneClientContext);
  let contentSchema: ContentSchema | undefined;
  try {
    const { data } = await cli.getType({ type: content['@type'] });
    // Like the CMS UI's loaders, without the backend's URLs, such as the
    // vocabularies' `@id`.
    contentSchema = flattenToAppURL(data) as unknown as ContentSchema;
  } catch {
    contentSchema = undefined;
  }
  return { content, contentSchema };
}

export default function Content() {
  const { content } = useLoaderData<typeof loader>();
  const location = useLocation();

  return <SlotRenderer name="main" content={content} location={location} />;
}
