import { useCallback, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation, useRouteLoaderData } from 'react-router';
import { getContentLanguage, useLoadLanguage } from '@plone/helpers';
import config from '@plone/registry';
import type { Content, RootLoaderData } from '@plone/types';
import {
  PlateController,
  PlateRenderer,
  type Value,
} from '@plone/plate/components/editor';
import { hasTableCalculation } from '@plone/plate/components/editor/plugins/table/table-calc';
import somersaultRendererConfig from '@plone/plate/config/presets/somersault-renderer';
import { MAIN_REGION } from '@plone/plate/constants';
import SlotRenderer from '../slots/SlotRenderer';

type SomersaultRendererProps = {
  content: Content;
};

const SomersaultRenderer = ({ content }: SomersaultRendererProps) => {
  const location = useLocation();
  // Plate's i18n contract follows react-i18next, so `t` is passed as is.
  const { t, i18n } = useTranslation();
  // What a table calculates and sorts follows the language of the page, not
  // the language of the interface.
  const site = useRouteLoaderData<RootLoaderData>('root')?.site;
  const contentLanguage = getContentLanguage(content.language, site);
  const somersaultBlock = content.blocks?.[MAIN_REGION] as
    { value?: Value } | undefined;
  // The note of a calculation that a table writes again while a visitor
  // filters it is in the language of the page. Only a page with such a table
  // loads the texts of that language, and it does not wait for them: it
  // shows the stored note until then.
  const calculates = useMemo(
    () => hasTableCalculation(somersaultBlock?.value),
    [somersaultBlock?.value],
  );
  useLoadLanguage(i18n, calculates ? contentLanguage : undefined);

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
        t={t}
        language={i18n.language}
        contentLanguage={contentLanguage}
      />
    </PlateController>
  ) : null;
};

export default SomersaultRenderer;
