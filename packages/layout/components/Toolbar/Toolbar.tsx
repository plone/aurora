/**
 * CMS Toolbar — rendered inside a Shadow DOM for full CSS isolation.
 *
 * Why Shadow DOM?
 * Third-party Plone themes can ship any CSS they like. A theme's rules must
 * never leak into the toolbar, and the toolbar's rules must never leak into
 * the public page. Shadow DOM provides a hard boundary: styles declared
 * inside the shadow root do not inherit from the host page, and the host
 * page's selectors cannot pierce the boundary.
 *
 * The toolbar is client-side only (useEffect attaches the shadow root).
 * On the server the host <div> is rendered as an inert empty element, which
 * is acceptable because permission-gated UI requires an authenticated request
 * anyway.
 *
 * React context (Jotai, Router, Pluggables…) flows through createPortal
 * unchanged — portals preserve the React tree's context even when the DOM
 * target is a shadow root.
 */

import { createPortal } from 'react-dom';
import { useCallback, useEffect, useRef, useState } from 'react';
import styles from './Toolbar.module.css';
import toolbarInnerStyles from './Toolbar-inner.css?inline';
import { useTranslation } from 'react-i18next';
import { UNSAFE_PortalProvider } from 'react-aria';
import { Pluggable } from '../Pluggable';

const PARTS: [selector: string, part: string][] = [
  [
    '.toolbar-region > button, .toolbar-region > a, .toolbar-button',
    'toolbar-button',
  ],
  ['.react-aria-Popover', 'popover'],
];

/**
 * Names the pieces the toolbar's plugs and react-aria render (the buttons, the
 * popovers) with a `part` attribute, as a theme can style them with
 * `#toolbar::part(toolbar-button)`. There are no nested shadow roots, so no
 * `exportparts` is needed.
 */
const applyParts = (root: ShadowRoot) => {
  for (const [selector, part] of PARTS) {
    root.querySelectorAll(selector).forEach((element) => {
      if (!element.part.contains(part)) element.part.add(part);
    });
  }
};

function ToolbarInner() {
  const { t } = useTranslation();

  return (
    <nav
      aria-label={t('layout.toolbar.label')}
      className="toolbar"
      part="toolbar"
    >
      <div className="toolbar-buttons" part="toolbar-buttons">
        <div className="toolbar-region toolbar-top" part="toolbar-region">
          <Pluggable name="toolbar-top" />
        </div>
        <div className="toolbar-region toolbar-bottom" part="toolbar-region">
          <Pluggable name="toolbar-bottom" />
        </div>
      </div>
    </nav>
  );
}

/**
 * Renders a fixed CMS toolbar on the left side of the viewport, isolated from
 * the host-page stylesheet via Shadow DOM.
 *
 * Extensibility is handled by the Pluggable system:
 *   • `toolbar-top`    — slot at the top of the toolbar
 *   • `toolbar-bottom` — slot at the bottom of the toolbar
 *
 * Register items with `<Plug pluggable="toolbar-top" id="my-button">`
 * More info about Pluggables: https://6.docs.plone.org/volto/development/pluggables.html
 */
const Toolbar = () => {
  const [shadowRoot, setShadowRoot] = useState<ShadowRoot | null>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const portalContainerRef = useRef<HTMLDivElement>(null);
  const getContainer = useCallback(() => portalContainerRef.current, []);

  useEffect(() => {
    if (!hostRef.current || hostRef.current.shadowRoot) return;
    const root = hostRef.current.attachShadow({ mode: 'open' });
    setShadowRoot(root);
  }, []);

  // The plugs and the popovers render after this does, so the parts follow
  // the shadow root's content.
  useEffect(() => {
    if (!shadowRoot) return;
    applyParts(shadowRoot);
    const observer = new MutationObserver(() => applyParts(shadowRoot));
    observer.observe(shadowRoot, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [shadowRoot]);

  // The host element is always rendered, so the ref is stable. No content is
  // placed in the shadow root until we know the user can edit.
  return (
    <div ref={hostRef} id="toolbar" className={styles.toolbar}>
      {shadowRoot &&
        createPortal(
          /* UNSAFE_PortalProvider tells React Aria where to render
            overlay elements (popovers, menus, tooltips). By default,
            React Aria appends them to document.body, which is outside
            the shadow DOM, so they would miss the toolbar's scoped
            styles and be invisible or unstyled. Pointing getContainer
            at #toolbar-portals keeps overlays inside the shadow root
            where they inherit the toolbar's CSS. */
          <UNSAFE_PortalProvider getContainer={getContainer}>
            <style>{toolbarInnerStyles}</style>
            <ToolbarInner />
            <div ref={portalContainerRef} id="toolbar-portals" />
          </UNSAFE_PortalProvider>,
          shadowRoot,
        )}
    </div>
  );
};

export default Toolbar;
