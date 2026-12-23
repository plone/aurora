import RenderBlocks from '../blocks/RenderBlocks';
import type { SlotComponentProps } from './SlotRenderer';
import { hasBlocksData } from '@plone/helpers';
import { getContentView } from '../helpers/contentView';

const ContentArea = (props: SlotComponentProps) => {
  const { content } = props;

  if (
    ['Document', 'Plone Site', 'LRF', 'News Item'].includes(content['@type']) &&
    hasBlocksData(content)
  ) {
    return (
      <>
        <RenderBlocks content={content} />
      </>
    );
  } else {
    const View = getContentView(content);
    return <View />;
  }
};

export default ContentArea;
