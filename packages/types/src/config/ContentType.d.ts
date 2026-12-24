import type { ContentTypeMap } from '../content';
import type { RegisteredComponent } from './Components';
import type { InitialBlocks } from './Blocks';
import type { SVGReactComponent } from '../icons';

/**
 * The options of `config.setContentType`: how a content type looks and
 * behaves. Each field writes one registry key, and a field that is not given
 * leaves that key alone. See `config.setContentType` for the rules of each.
 */
export interface ContentTypeOptions {
  /** The `@type` of the content type, such as `Video`. */
  type: keyof ContentTypeMap | (string & {});
  /** The view of the content, `config.views.contentTypesViews`. */
  view?: React.ComponentType<any>;
  /**
   * The icon in the "Add" menu, and wherever the type is shown,
   * `config.settings.contentIcons`.
   */
  icon?: SVGReactComponent | string;
  /**
   * The blocks a new item starts with, `config.blocks.initialBlocks`: a Plate
   * document in Plone Aurora, block types or block data in Volto.
   */
  initialBlocks?: InitialBlocks;
  /**
   * The node, or the Plone block `@type`, where the editor of a new item
   * places the cursor, `config.blocks.initialBlocksFocus`.
   */
  initialBlocksFocus?: string;
  /**
   * Whether links to items of the type download the file, for anonymous users,
   * `config.settings.downloadableObjects`. Excludes `viewableInBrowser`.
   */
  downloadable?: boolean;
  /**
   * Whether links to items of the type open the file in the browser, for
   * anonymous users, `config.settings.viewableInBrowserObjects`. Excludes
   * `downloadable`.
   */
  viewableInBrowser?: boolean;
  /** The form that adds an item of the type, registered as `AddForm`. */
  addForm?: RegisteredComponent<'AddForm'>;
  /** The form that edits an item of the type, registered as `EditForm`. */
  editForm?: RegisteredComponent<'EditForm'>;
  /** The form that translates an item of the type, registered as `TranslateForm`. */
  translateForm?: RegisteredComponent<'TranslateForm'>;
  /** Whether the type's pages hide their breadcrumbs, `config.settings.hideBreadcrumbs`. */
  hideBreadcrumbs?: boolean;
  /** Whether the type is in the "most used" group of the "Add" menu, `config.settings.mostUsedTypes`. */
  mostUsed?: boolean;
}

/** The name of `ContentTypeOptions` in Volto. */
export type SetContentTypeOptions = ContentTypeOptions;
