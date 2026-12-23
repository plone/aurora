import { useEffect, useRef, useState } from 'react';
import type { BlockSettingsActionsProps } from '@plone/types';
import { ReverseIcon } from '@plone/icons';
import config from '@plone/registry';
import {
  SettingsAction,
  SettingsActions,
  SettingsSection,
} from '@plone/plate/components/ui/settings-controls';
import {
  getTeaserContentTarget,
  getTeaserTargetTexts,
  pickTeaserTarget,
} from './utils';

/**
 * The teaser's settings action: it reads its target again, and takes its
 * current title, description, kicker and image. The teaser keeps what it
 * read of its target when it was picked, so it doesn't follow later changes
 * to the target on its own, and a customized teaser keeps its own texts.
 * External links have nothing to read.
 */
const TeaserSettingsActions = ({
  data,
  onChangeBlock,
}: BlockSettingsActionsProps) => {
  const target = getTeaserContentTarget(data.href);
  const [state, setState] = useState<'idle' | 'loading' | 'error'>('idle');
  const controllerRef = useRef<AbortController | null>(null);

  useEffect(() => () => controllerRef.current?.abort(), []);

  const fetchContentItem = config.getUtility({
    name: 'default',
    type: 'fetchContentItem',
  }).method;

  if (!target || !fetchContentItem) return null;

  const refresh = async () => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setState('loading');
    try {
      const item = await fetchContentItem(
        target['@id'] as string,
        controller.signal,
      );
      if (controller.signal.aborted) return;
      if (!item) {
        setState('error');
        return;
      }
      const fresh = pickTeaserTarget(
        item as unknown as Record<string, unknown>,
      );
      onChangeBlock({
        ...data,
        href: [fresh],
        ...getTeaserTargetTexts(fresh),
        // The target's own image, instead of an override.
        preview_image: undefined,
      });
      setState('idle');
    } catch {
      if (!controller.signal.aborted) setState('error');
    }
  };

  return (
    <SettingsSection title="Target" className="mt-6">
      <SettingsActions label="Teaser actions">
        <SettingsAction
          icon={<ReverseIcon />}
          isDisabled={state === 'loading'}
          onPress={refresh}
        >
          Reset to target
        </SettingsAction>
      </SettingsActions>
      <p className="mt-2 text-xs text-quanta-pigeon">
        {data.overwrite
          ? 'Replaces the title, description, kicker and image with the current ones of the target.'
          : 'Takes the current title, description and image of the target.'}
      </p>
      {state === 'error' ? (
        <p className="mt-2 text-sm text-quanta-candy" role="alert">
          The target could not be read. It may have been moved or deleted.
        </p>
      ) : null}
    </SettingsSection>
  );
};

export default TeaserSettingsActions;
