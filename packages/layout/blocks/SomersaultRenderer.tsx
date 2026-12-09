import { useCallback } from 'react';
import { useLocation } from 'react-router';
import config from '@plone/registry';
import type { Content } from '@plone/types';
import {
  PlateController,
  PlateRenderer,
  type Value,
} from '@plone/plate/components/editor';
import somersaultRendererConfig from '@plone/plate/config/presets/somersault-renderer';
import { MAIN_REGION } from '@plone/plate/constants';
import SlotRenderer from '../slots/SlotRenderer';

type SomersaultRendererProps = {
  content: Content;
};

const SomersaultRenderer = ({ content }: SomersaultRendererProps) => {
  const location = useLocation();
  const somersaultBlock = content.blocks?.[MAIN_REGION] as
    { value?: Value } | undefined;

  // The slots the Plate document renders, such as `belowTitle` below the page
  // title. A slot without a component that applies renders nothing, not even
  // its wrapper.
  const renderSlot = useCallback(
    (name: string) => {
      const slots = config.getSlot(name, {
        content,
        location,
        navRoot: content?.['@components']?.navroot?.navroot,
      });

      return slots?.length ? (
        <SlotRenderer name={name} content={content} location={location} />
      ) : null;
    },
    [content, location],
  );

  return somersaultBlock?.value ? (
    <PlateController>
      <PlateRenderer
        editorConfig={somersaultRendererConfig}
        value={somersaultBlock.value as Value}
        renderSlot={renderSlot}
      />
    </PlateController>
  ) : null;
};

export default SomersaultRenderer;
