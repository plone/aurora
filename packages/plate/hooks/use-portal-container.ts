import { useEffect, useState } from 'react';
import { useUNSAFE_PortalContext } from 'react-aria';

/**
 * The element where the host wants overlays rendered, for the `container`
 * prop of a Radix portal: the one react-aria's portal provider names, such
 * as the theme scope that `@plone/layout`'s `PortalScope` sets in the Aurora
 * Public UI. Without a provider (the editor, Volto), it's `undefined`, and
 * Radix renders into `document.body` as before.
 *
 * Read after mounting: the container's own ref is only set then.
 */
export function usePortalContainer() {
  const { getContainer } = useUNSAFE_PortalContext();
  const [container, setContainer] = useState<HTMLElement | undefined>();
  useEffect(() => {
    setContainer(getContainer?.() ?? undefined);
  }, [getContainer]);
  return container;
}
