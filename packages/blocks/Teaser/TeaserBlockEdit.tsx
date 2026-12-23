import { useCallback, type ComponentType } from 'react';
import type { BlockEditProps } from '@plone/types';
import { LinkIcon } from '@plone/icons';
import config from '@plone/registry';
import { getRelationTarget } from '@plone/helpers';
import BlockPlaceholder from '../components/BlockPlaceholder';
import TeaserBlockView from './TeaserBlockView';
import { getTeaserTextsForTarget, TEASER_TARGET_ATTRS } from './utils';

const TeaserEdit = (props: BlockEditProps) => {
  const { data, setBlock } = props;
  const href = getRelationTarget(data.href as any);
  const ObjectBrowserWidget = config.getWidget('object_browser') as
    ComponentType<any> | undefined;
  const onTargetChange = useCallback(
    (selectedItems: Array<Record<string, any>>) => {
      const selectedTarget = selectedItems?.[0];

      if (!selectedTarget) {
        setBlock({
          ...data,
          href: undefined,
          preview_image: undefined,
        });
        return;
      }

      setBlock({
        ...data,
        href: [selectedTarget],
        ...getTeaserTextsForTarget(data, selectedTarget),
      });
    },
    [data, setBlock],
  );

  if (!href) {
    return (
      <BlockPlaceholder
        block="teaser"
        icon={LinkIcon}
        label="Add a teaser"
        title="Add your teaser"
        hint="Pick existing content, or paste a link to a page of this site or of another one"
      >
        {ObjectBrowserWidget ? (
          <ObjectBrowserWidget
            mode="single"
            variant="placeholder"
            allowExternals
            onChange={onTargetChange}
            selectedItemAttrs={[...TEASER_TARGET_ATTRS]}
          />
        ) : null}
      </BlockPlaceholder>
    );
  }

  return <TeaserBlockView {...props} isEditMode />;
};

export default TeaserEdit;
