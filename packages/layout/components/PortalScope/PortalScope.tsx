import { useCallback, type ReactNode, type RefObject } from 'react';
import { UNSAFE_PortalProvider } from 'react-aria';

type PortalScopeProps = {
  /** The element the overlays render into. */
  containerRef: RefObject<HTMLElement | null>;
  children: ReactNode;
};

/**
 * Makes the overlays of the react-aria components below it (menus, popovers,
 * modals, tooltips) render inside `containerRef`'s element, instead of at the
 * end of `document.body`.
 *
 * In the Public UI the container is `.app-slot`, where a theme sets its token
 * values (colours, font, line height): an overlay inside it gets them, one in
 * `body` does not. The Toolbar has its own provider, which wins inside it.
 *
 * react-aria renders no overlay at all when `getContainer` returns null, so it
 * falls back to `document.body` while the element isn't mounted. It runs on
 * the client only, when an overlay opens, never during server rendering.
 */
export const PortalScope = ({ containerRef, children }: PortalScopeProps) => {
  const getContainer = useCallback(
    () => containerRef.current ?? document.body,
    [containerRef],
  );
  return (
    <UNSAFE_PortalProvider getContainer={getContainer}>
      {children}
    </UNSAFE_PortalProvider>
  );
};

export default PortalScope;
