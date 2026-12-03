import RenderBlocks from '../blocks/RenderBlocks';
import type { RootLoaderData } from '@plone/types';
import config from '@plone/registry';
import { hasBlocksData } from '@plone/helpers';
import { useRouteLoaderData } from 'react-router';
import DocumentTitle from '../components/DocumentTitle/DocumentTitle';

export default function DefaultView() {
  const rootData = useRouteLoaderData<RootLoaderData>('root');
  const Container = config.getComponent('Container').component!;

  if (!rootData || rootData.content['@type'] !== 'News Item') {
    return null;
  }

  const { content } = rootData;
  const hasBlocks = hasBlocksData(content);

  return (
    <Container width="default">
      {hasBlocks && <RenderBlocks content={content} />}
      {!hasBlocks && (
        <>
          <DocumentTitle>{content.title}</DocumentTitle>
          {Boolean(content.description) && (
            <p className="documentDescription">{content.description}</p>
          )}
        </>
      )}
    </Container>
  );
}
