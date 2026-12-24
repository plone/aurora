// The props of Volto's add, edit and translate forms. Plone Aurora declares its
// own in `ComponentsPropsMap`.
import type { Content } from '../content';
import type { History, Location } from '../router';
import type { JSONSchema } from './Blocks';

/**
 * The props that the `Add` and `Edit` views give to a form of a content
 * type, whether it is the default one or one registered for the type.
 */
export interface ContentFormProps {
  /**
   * The schema of the content type.
   */
  schema: JSONSchema;
  /**
   * The path of the view, such as `/news/edit` or `/news/add`.
   */
  pathname: string;
  /**
   * The ref that the view's Save button submits through: it calls
   * `formRef.current.onSubmit()`. Give it to the `Form` component as its
   * `ref`.
   */
  formRef: React.Ref<any>;
  /**
   * Saves the item. `Form` calls it with the data of the form.
   */
  onSubmit: (data: Record<string, any>) => void;
  /**
   * The error of the last save, if it failed.
   */
  requestError?: string | null;
  /**
   * Whether the item is being saved.
   */
  loading?: boolean;
  /**
   * Whether the item is edited with blocks.
   */
  visual: boolean;
  /**
   * Whether the form is the selected one, when the view shows more than one.
   */
  isFormSelected?: boolean;
  /**
   * Selects the form, when the view shows more than one.
   */
  onSelectForm?: () => void;
  history?: History;
  location?: Location;
  token?: string | null;
}

/**
 * The props of the form that adds an item, registered as `AddForm`.
 */
export interface AddFormProps extends ContentFormProps {
  /**
   * The content type of the new item.
   */
  type: string;
  /**
   * The container the item is added to.
   */
  content?: Content | null;
  /**
   * The data the form starts with. When it is given, it replaces the initial
   * blocks and the defaults of the schema.
   */
  initialFormData?: Record<string, any>;
}

/**
 * The props of the form that adds a translation of an item, registered as
 * `TranslateForm`.
 */
export interface TranslateFormProps extends AddFormProps {
  /**
   * The item being translated.
   */
  translationObject: Content;
  /**
   * The language code of the translation.
   */
  language: string;
}

/**
 * The props of the form that edits an item, registered as `EditForm`.
 */
export interface EditFormProps extends ContentFormProps {
  /**
   * The edited item.
   */
  content: Content;
}
