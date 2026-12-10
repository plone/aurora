import {
  RouterContextProvider,
  useLoaderData,
  useLocation,
  type LoaderFunctionArgs,
} from 'react-router';
import SlotRenderer from '@plone/layout/slots/SlotRenderer';
import { showsContentFields } from '@plone/layout/helpers/contentView';
import type { ContentSchema } from '@plone/layout/views/DefaultView';
import {
  ploneClientContext,
  ploneContentContext,
} from '@plone/react-router/context';

export async function loader({
  context,
}: LoaderFunctionArgs<RouterContextProvider>) {
  const content = context.get(ploneContentContext);
  if (!showsContentFields(content)) {
    return { content };
  }

  // The default view shows the fields of a content without blocks, with the
  // schema of its content type. Without it, the view shows the title only.
  const cli = context.get(ploneClientContext);
  let contentSchema: ContentSchema | undefined;
  try {
    const { data } = await cli.getType({ type: content['@type'] });
    contentSchema = data as unknown as ContentSchema;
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
