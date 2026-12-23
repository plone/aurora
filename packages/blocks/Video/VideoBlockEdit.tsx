import type { BlockEditProps } from '@plone/types';
import { useTranslation } from 'react-i18next';
import { VideoIcon, WorldIcon } from '@plone/icons';
import BlockPlaceholder from '../components/BlockPlaceholder';
import PlaceholderInput from '../components/PlaceholderInput';
import { isPlayableVideoURL } from './VideoBlockBody';
import VideoBlockView from './VideoBlockView';

const VideoBlockEdit = (props: BlockEditProps) => {
  const { data, setBlock } = props;
  const { t } = useTranslation();

  if (data.url && isPlayableVideoURL(data.url)) {
    return <VideoBlockView data={data} isEditMode />;
  }

  return (
    <BlockPlaceholder
      block="video"
      icon={VideoIcon}
      label={t('blocks.video.placeholder-label')}
      title={t('blocks.video.placeholder-title')}
      hint={t('blocks.video.placeholder-hint')}
    >
      <PlaceholderInput
        // Follows the URL field of the sidebar.
        key={data.url}
        icon={WorldIcon}
        label={t('blocks.video.url-label')}
        placeholder={data.placeholder || t('blocks.video.url-placeholder')}
        submitLabel={t('blocks.video.url-submit')}
        errorMessage={t('blocks.video.url-error')}
        invalidValue={data.url}
        onSubmit={(url) => {
          if (!isPlayableVideoURL(url)) return false;
          setBlock({ ...data, url });
          return true;
        }}
      />
    </BlockPlaceholder>
  );
};

export default VideoBlockEdit;
