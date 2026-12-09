import { useCallback, type ComponentType } from 'react';
import type { BlockEditProps } from '@plone/types';
import { LinkIcon } from '@plone/icons';
import config from '@plone/registry';
import TeaserBlockView from './TeaserBlockView';
import { getTeaserTextsForTarget, TEASER_TARGET_ATTRS } from './utils';

const asFirstItem = <T,>(value: T | T[] | undefined): T | undefined =>
  Array.isArray(value) ? value[0] : value;

const TeaserEdit = (props: BlockEditProps) => {
  const { data, setBlock } = props;
  const href = asFirstItem(data.href as any);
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
      <div
        className="block-teaser__placeholder"
        role="group"
        aria-label="Add a teaser"
      >
        <div className="block-teaser__placeholder-badge">
          <LinkIcon className="block-teaser__placeholder-icon" aria-hidden />
        </div>
        <p className="block-teaser__placeholder-title">Add your teaser</p>
        {ObjectBrowserWidget ? (
          <div className="block-teaser__placeholder-actions">
            <ObjectBrowserWidget
              mode="single"
              variant="placeholder"
              allowExternals
              onChange={onTargetChange}
              selectedItemAttrs={[...TEASER_TARGET_ATTRS]}
            />
          </div>
        ) : null}
        <p className="block-teaser__placeholder-text">
          Pick existing content, or paste a link to a page of this site or of
          another one
        </p>
      </div>
    );
  }

  return <TeaserBlockView {...props} isEditMode />;
};

export default TeaserEdit;
