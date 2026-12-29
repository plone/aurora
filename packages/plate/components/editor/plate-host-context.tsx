import * as React from 'react';

/**
 * How far the host's own panels reach over the page from the left and the
 * right edge of the window, in pixels.
 */
export type HostInsets = { left: number; right: number };

/*
 * What the host app offers the editor, all optional. A host without them,
 * such as a plain `PlateEditor` in Storybook or in another app, still gets a
 * working editor.
 */
export type PlateHostContextValue = {
  /**
   * The element where block settings render, such as the host's sidebar.
   * Without it, settings open in a popover next to the block.
   */
  settingsContainer?: () => HTMLElement | null;
  /**
   * Reports the host's panels that lie over the page, such as a toolbar, a
   * navigation panel or a sidebar, so the editor's popovers keep clear of
   * them. The editor calls it when a popover opens. The host calls `onChange`
   * with the current insets at once, and again whenever a panel moves, until
   * the function it returned is called. Without it, popovers only keep clear
   * of the edges of the window.
   *
   * Pass a stable function, defined outside the component or memoized with
   * `useCallback`. A new one on every render makes the editor stop and start
   * observing each time the host renders while a popover is open, and
   * re-renders everything that reads this context.
   */
  observeInsets?: (onChange: (insets: HostInsets) => void) => () => void;
};

const PlateHostContext = React.createContext<PlateHostContextValue>({});

export const PlateHostProvider = PlateHostContext.Provider;

export const usePlateHost = () => React.useContext(PlateHostContext);

const NO_INSETS: HostInsets = { left: 0, right: 0 };

/** The host's insets (`observeInsets`), kept up to date while `active`. */
export const useHostInsets = (active: boolean): HostInsets => {
  const { observeInsets } = usePlateHost();
  const [insets, setInsets] = React.useState(NO_INSETS);

  React.useLayoutEffect(() => {
    if (!active || !observeInsets) return;
    return observeInsets((next) =>
      setInsets((current) =>
        current.left === next.left && current.right === next.right
          ? current
          : next,
      ),
    );
  }, [active, observeInsets]);

  return insets;
};
