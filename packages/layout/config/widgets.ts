import type { ConfigType } from '@plone/registry';
import {
  ArrayViewWidget,
  BooleanViewWidget,
  DateViewWidget,
  DatetimeViewWidget,
  DescriptionViewWidget,
  EmailViewWidget,
  FileViewWidget,
  HiddenViewWidget,
  ImageViewWidget,
  ObjectViewWidget,
  PasswordViewWidget,
  RelationsViewWidget,
  RelationViewWidget,
  RichTextViewWidget,
  SelectViewWidget,
  StaticTextViewWidget,
  TextViewWidget,
  TitleViewWidget,
  TokenViewWidget,
  UrlViewWidget,
} from '../components/ViewWidgets';

/**
 * The view widgets, in `config.widgets.views`, with the keys of Volto's. The
 * default view shows the fields of a content without blocks with them (see
 * `getViewWidget`). A view widget registered before keeps its key.
 */
export default function install(config: ConfigType) {
  const views = config.widgets.views ?? {};

  config.widgets.views = {
    ...views,
    default: views.default ?? TextViewWidget,
    choices: views.choices ?? SelectViewWidget,
    id: {
      file: FileViewWidget,
      image: ImageViewWidget,
      relatedItems: RelationsViewWidget,
      subjects: TokenViewWidget,
      ...views.id,
    },
    widget: {
      array: ArrayViewWidget,
      boolean: BooleanViewWidget,
      choices: SelectViewWidget,
      date: DateViewWidget,
      datetime: DatetimeViewWidget,
      description: DescriptionViewWidget,
      email: EmailViewWidget,
      file: FileViewWidget,
      image: ImageViewWidget,
      password: PasswordViewWidget,
      relation: RelationViewWidget,
      relations: RelationsViewWidget,
      richtext: RichTextViewWidget,
      string: TextViewWidget,
      tags: TokenViewWidget,
      textarea: TextViewWidget,
      title: TitleViewWidget,
      url: UrlViewWidget,
      internal_url: UrlViewWidget,
      static_text: StaticTextViewWidget,
      hidden: HiddenViewWidget,
      object: ObjectViewWidget,
      ...views.widget,
    },
    vocabulary: { ...views.vocabulary },
    type: {
      array: ArrayViewWidget,
      boolean: BooleanViewWidget,
      ...views.type,
    },
  };

  return config;
}
