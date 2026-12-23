import type { BlockEditProps } from '@plone/types';
import { useTranslation } from 'react-i18next';
import { MapIcon } from '@plone/icons';
import BlockPlaceholder from '../components/BlockPlaceholder';
import PlaceholderInput from '../components/PlaceholderInput';

/** The address of the map in the embed code, or '' without one. */
const getEmbedSrc = (embedCode: string) =>
  new DOMParser()
    .parseFromString(embedCode, 'text/html')
    .querySelector('iframe')?.src ?? '';

const MapsBlockEdit = (props: BlockEditProps) => {
  const { t } = useTranslation();
  const { onChangeBlock, data, block, selected } = props;

  return (
    <div className="block-maps__frame">
      {data.url ? (
        <iframe
          title={t('blocks.maps.embedded-map-block')}
          src={data.url}
          className="block-maps__iframe"
          allowFullScreen
        />
      ) : (
        <BlockPlaceholder
          block="maps"
          icon={MapIcon}
          label={t('blocks.maps.placeholder-label')}
          title={t('blocks.maps.placeholder-title')}
          hint={t('blocks.maps.instructions')}
        >
          <PlaceholderInput
            label={t('blocks.maps.embed-code-label')}
            placeholder={
              data.placeholder || t('blocks.maps.maps-block-input-placeholder')
            }
            submitLabel={t('blocks.maps.embed-code-submit')}
            errorMessage={t('blocks.maps.code-error')}
            onSubmit={(embedCode) => {
              const url = getEmbedSrc(embedCode);
              if (!url) return false;
              onChangeBlock(block, { ...data, url });
              return true;
            }}
          />
        </BlockPlaceholder>
      )}
      {!selected && <div className="map-overlay" />}
    </div>
  );
};

export default MapsBlockEdit;
