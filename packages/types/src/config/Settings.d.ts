import { Content } from '../content';
import { BlocksFormData } from '../blocks/index';
import { ConfigData } from '.';
import { Controlpanel, ControlPanelSchema } from '..';
import type { SVGReactComponent } from '../icons';

type apiExpandersType =
  | { match: string; GET_CONTENT: string[] }
  | {
      match: string;
      GET_CONTENT: string[];
      querystring:
        | { [key: string]: string }
        | ((
            config,
            querystring: { config: ConfigData; querystring: object },
          ) => { [key: string]: string });
    };

/**
 * Parameters of the `plone.restapi` expanders, by name, such as
 * `expand.navigation.depth`. A list is sent as one value, separated by commas.
 */
export type ContentExpandParams = {
  [name: `expand.${string}`]: string | number | boolean | string[];
};

/**
 * A Plone Aurora expander: components to expand in the main content request.
 */
export type ContentExpander = {
  /** The path the expander applies to, and every path below it. `''` or `'/'` matches every page. */
  match: string;
  /** The names of the `plone.restapi` components to expand. */
  expand: string[];
  /**
   * Parameters of the expanded components. When several expanders set the same
   * one, lists are merged, and otherwise the last value wins.
   */
  params?: ContentExpandParams;
  /** When `true`, the expander applies to signed-in users only. */
  authenticated?: boolean;
};

type styleClassNameExtendersType = ({
  block,
  content,
  data,
  classNames,
}: {
  block: string;
  content: Content;
  data: BlocksFormData;
  classNames: string[];
}) => string[];

type IconType = { [key: string]: SVGReactComponent } | Record<string, string>; // Volto ones

export type PlateConfig = {
  editorConfig: {
    plugins: any[];
    [key: string]: unknown;
  };
  rendererConfig: {
    plugins: any[];
    [key: string]: unknown;
  };
  floatingToolbarButtons?: React.ComponentType<any>;
};

interface PlateSettings {
  block: PlateConfig;
}

/**
 * Pixel widths of the layout, for the `sizes` attribute of images. A `sizes`
 * value cannot read CSS custom properties, so keep these in step with the
 * theme's container width tokens.
 */
export interface LayoutSettings {
  /** Below this viewport width, in pixels, blocks take the full viewport. */
  tabletBreakpoint: number;
  /**
   * The largest width, in pixels, of each block width in
   * `config.blocks.widths`, by name. A block width not listed here, such as
   * `full`, takes the whole viewport.
   */
  containerWidths: Record<string, number>;
}

/** A skin of the site's theme: another set of values for its tokens. */
export interface SkinSetting {
  /** The skin's name: the value of `data-skin` on the `html` element. */
  name: string;
  /** The name people read, such as "Nieve". */
  title: string;
}

export interface SettingsConfig {
  [key: string]: unknown;
  layout?: LayoutSettings;
  host: string;
  port: string;
  publicURL: string;
  apiPath: string;
  apiExpanders: Array<apiExpandersType | ContentExpander>;
  devProxyToApiPath: string | undefined;
  proxyRewriteTarget: string | undefined;
  actions_raising_api_errors: string[];
  internalApiPath: string | undefined;
  websockets: string | false;
  /** Volto only. */
  apiSuffix?: string;
  legacyTraverse: string | false;
  cookieExpires: number;
  nonContentRoutes: Array<string | RegExp>;
  richtextEditorSettings: unknown;
  richtextViewSettings: unknown;
  imageObjects: string[];
  reservedIds: string[];
  downloadableObjects: string[];
  viewableInBrowserObjects: string[];
  listingPreviewImageField: string;
  openExternalLinkInNewTab: boolean;
  notSupportedBrowsers: string[];
  defaultPageSize: number;
  /** Items per page in the Contents view (`@plone/contents`). Default: 10. */
  contentsPageSize?: number;
  supportedLanguages: string[]; // TODO: Improve list of possible values
  navDepth: number;
  expressMiddleware: unknown;
  defaultBlockType: string; // TODO: Improve list of possible values
  verticalFormTabs: boolean;
  useEmailAsLogin: boolean;
  persistentReducers: string[];
  initialReducersBlacklist: string[];
  asyncPropsExtenders: unknown[];
  contentIcons: IconType;
  loadables: unknown;
  lazyBundles: {
    [key: string]: string[];
  };
  appExtras: {
    match: string;
    component: React.ComponentType;
    props: {
      [key: string]: unknown;
    };
  }[];
  maxResponseSize: number;
  maxFileUploadSize: number | null;
  serverConfig: unknown;
  storeExtenders: unknown[];
  showTags: boolean;
  showRelatedItems: boolean;
  controlpanels: Controlpanel[];
  controlPanelsIcons: IconType;
  controlPanelsIconNames: IconType;
  filterControlPanels: (controlpanels: Controlpanel[]) => Controlpanel[];
  filterControlPanelsSchema: (schema: Controlpanel) => ControlPanelSchema;
  /**
   * What the content types control panel knows about behaviors beyond what
   * the backend says, by behavior name. Merged over its defaults for the core
   * behaviors. See `BehaviorMetadata` in `@plone/controlpanels`.
   */
  behaviorMetadata?: Record<
    string,
    {
      group?: string;
      includes?: string[];
      alternatives?: string[];
      deprecated?: boolean;
      replacement?: string;
      addsFields?: boolean;
      aliases?: string[];
    }
  >;
  /**
   * The colors the content types control panel shows workflow states with,
   * by state id, over its defaults. A color is a Quanta color family. See
   * "Workflow state colors" in the README of `@plone/controlpanels`.
   */
  workflowStateColors?: Record<
    string,
    'gray' | 'blue' | 'teal' | 'green' | 'yellow' | 'red'
  >;
  externalRoutes: {
    match?: string | { path: string; exact: boolean; strict: boolean };
  }[];

  showSelfRegistration: boolean;
  contentMetadataTagsImageField: string;
  maxUndoLevels: number;
  addonsInfo: unknown;
  workflowMapping: unknown;
  errorHandlers: unknown[];
  styleClassNameConverters: unknown;
  hashLinkSmoothScroll: boolean;
  styleClassNameExtenders: styleClassNameExtendersType[];
  querystringSearchGet: boolean;
  blockSettingsTabFieldsetsInitialStateOpen: boolean;
  excludeLinksAndReferencesMenuItem: boolean;
  siteTitleFormat: {
    includeSiteTitle: boolean;
    titleAndSiteTitleSeparator: string;
  };
  cssLayers: string[];
  /**
   * The skins of the site's theme. The first is the default: it applies
   * without a `data-skin` attribute, and each other skin applies with its
   * name in `data-skin` on the `html` element. The theme sets the whole
   * list: Agave sets its own, and a theme on top of Agave replaces it with
   * its skins. Tools that switch skins, such as the skin tuner, read it.
   */
  skins?: SkinSetting[];
  hideBreadcrumbs: string[]; // Content types for which to hide breadcrumbs
  plate: PlateSettings | Record<string, never>;
  mostUsedTypes: string[];
  /** Above this many languages the LanguageSwitcher is a dropdown menu. */
  languageSwitcherMenuThreshold?: number;
}
