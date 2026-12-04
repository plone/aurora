import { createContext, useContext, useEffect, useMemo } from 'react';
import type { ComponentType, DependencyList, ReactNode } from 'react';
import { RouterProvider } from 'react-aria-components';
import { fallbackTranslate, toTranslate } from './messages';
import type { Translate, TranslateFunction } from './messages';

export interface Notification {
  title: string;
  description?: string;
  variant?: 'success' | 'error' | 'info';
}

/** Shows a notification, e.g. a toast. */
export type Notify = (notification: Notification) => void;

/** A navigation the app held back, waiting for the user to decide. */
export interface NavigationBlocker {
  isBlocked: boolean;
  /** Goes on with the navigation. */
  proceed: () => void;
  /** Stays on the page. */
  cancel: () => void;
}

/**
 * A hook that holds back in-app navigation to the paths `shouldBlock` returns
 * true for, e.g. built on React Router's `useBlocker`. Every app passes its
 * own.
 */
export type UseBlocker = (
  shouldBlock: (nextPath: string) => boolean,
) => NavigationBlocker;

export interface PlugProps {
  /** The name of the app's pluggable, e.g. `toolbar-top`. */
  pluggable: string;
  /** Identifies the plug in the pluggable: a later plug with the same id replaces it. */
  id: string;
  /** The plug renders again when one of them changes. */
  dependencies?: DependencyList;
  children?: ReactNode;
}

/**
 * Renders its children in a pluggable of the app, e.g. a button in a
 * toolbar, like the `Plug` of `@plone/layout`. Every app passes its own.
 */
export type PlugComponent = ComponentType<PlugProps>;

export interface ControlPanelsProviderProps {
  children?: ReactNode;
  /**
   * Navigates to a path of the app. Links and other components with an
   * `href` call it instead of reloading the page.
   */
  navigate?: (path: string) => void;
  /** Turns a path into the `href` a link renders, e.g. to add a base path. */
  useHref?: (path: string) => string;
  /**
   * Translates the package's messages: react-i18next's `t`, or an adapter
   * with the same shape, like `translationFromIntl`. Shows the English text
   * when missing.
   */
  t?: TranslateFunction;
  /** Shows notifications. Does nothing when missing. */
  notify?: Notify;
  /**
   * Holds back in-app navigation, e.g. while there are unsaved changes.
   * Without it, only reloading and closing the page ask first.
   */
  useBlocker?: UseBlocker;
  /**
   * Puts content in the app's pluggables, e.g. its toolbar. Without it,
   * `Plug` renders nothing, so the screens keep their own controls too.
   */
  Plug?: PlugComponent;
}

interface ControlPanelsContextValue {
  translate: Translate;
  notify: Notify;
  navigate: (path: string) => void;
  useBlocker: UseBlocker;
  Plug?: PlugComponent;
}

const noop: Notify = () => {};

const notBlocked: NavigationBlocker = {
  isBlocked: false,
  proceed: () => {},
  cancel: () => {},
};
const neverBlock: UseBlocker = () => notBlocked;

// Without an app router, a full page load is the only way to navigate.
const assignLocation = (path: string) => {
  window.location.assign(path);
};

const ControlPanelsContext = createContext<ControlPanelsContextValue>({
  translate: toTranslate(fallbackTranslate),
  notify: noop,
  navigate: assignLocation,
  useBlocker: neverBlock,
});

/**
 * Connects the control panels to the app: its router, its translations and
 * its notifications. Every app renders the screens inside it.
 */
export function ControlPanelsProvider({
  children,
  navigate,
  useHref,
  t = fallbackTranslate,
  notify = noop,
  useBlocker = neverBlock,
  Plug,
}: ControlPanelsProviderProps) {
  const value = useMemo(
    () => ({
      translate: toTranslate(t),
      notify,
      navigate: navigate ?? assignLocation,
      useBlocker,
      Plug,
    }),
    [t, notify, navigate, useBlocker, Plug],
  );
  const content = (
    <ControlPanelsContext.Provider value={value}>
      {children}
    </ControlPanelsContext.Provider>
  );
  return navigate ? (
    <RouterProvider navigate={navigate} useHref={useHref}>
      {content}
    </RouterProvider>
  ) : (
    content
  );
}

export function useTranslate(): Translate {
  return useContext(ControlPanelsContext).translate;
}

export function useNotify(): Notify {
  return useContext(ControlPanelsContext).notify;
}

/** Navigates to a path of the app, e.g. after creating something. */
export function useNavigate(): (path: string) => void {
  return useContext(ControlPanelsContext).navigate;
}

/**
 * Renders its children in a pluggable of the app, through the `Plug` the
 * provider got. Renders nothing when the app has none.
 */
export function Plug(props: PlugProps) {
  const AppPlug = useContext(ControlPanelsContext).Plug;
  return AppPlug ? <AppPlug {...props} /> : null;
}

/**
 * Holds back navigation while `when` is true: in-app navigation through the
 * app's `useBlocker`, and reloading or closing the page through the browser.
 * In-app navigation to a path `allows` accepts goes on, e.g. to another tab
 * of the same item.
 */
export function useNavigationBlocker(
  when: boolean,
  allows: (nextPath: string) => boolean = () => false,
): NavigationBlocker {
  const useBlocker = useContext(ControlPanelsContext).useBlocker;
  const blocker = useBlocker((nextPath) => when && !allows(nextPath));
  useEffect(() => {
    if (!when) return;
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [when]);
  return blocker;
}
