import type { ConfigType } from '@plone/registry';
import { RecurrenceWidget } from '../components/RecurrenceWidget/RecurrenceWidget';
import { ObjectBrowserWidget } from '../components/ObjectBrowserWidget/ObjectBrowserWidget';
import ImageWidget, {
  ImageRelationWidget,
} from '../components/ImageWidget/ImageWidget';
import { BooleanWidget } from '../components/BooleanWidget/BooleanWidget';
import { TextWidget } from '../components/TextWidget/TextWidget';
import { TextareaWidget } from '../components/TextareaWidget/TextareaWidget';
import { DateWidget } from '../components/DateWidget/DateWidget';
import {
  AlignWidget,
  SizeWidget,
  WidthWidget,
} from '../components/PickerWidgets/PickerWidgets';
import { DateTimeWidget } from '../components/DateTimeWidget/DateTimeWidget';
import { QuerystringWidget } from '../components/QuerystringWidget/QuerystringWidget';
import { useQuerystringResults } from '../components/QuerystringWidget/useQuerystringResults';
import { useQuerystringIndexesUtility } from '../components/QuerystringWidget/useQuerystringIndexes';
import { SearchFiltersWidget } from '../components/SearchBlockWidgets/SearchFiltersWidget';
import { SearchOrderWidget } from '../components/SearchBlockWidgets/SearchOrderWidget';
import { SearchResultsWidget } from '../components/SearchBlockWidgets/SearchResultsWidget';
import { fetchItemAtPath } from '../components/ObjectBrowserWidget/manualLink';
import { SelectWidget } from '../components/SelectWidget/SelectWidget';
import { ArrayWidget } from '../components/ArrayWidget/ArrayWidget';
import { NumberWidget } from '../components/NumberWidget/NumberWidget';
import { FileWidget } from '../components/FileWidget/FileWidget';
import {
  EmailWidget,
  PasswordWidget,
  UrlWidget,
} from '../components/InputWidgets/InputWidgets';
import { ObjectWidget } from '../components/ObjectWidget/ObjectWidget';
import { ObjectListWidget } from '../components/ObjectListWidget/ObjectListWidget';
import { RichTextWidget } from '../components/RichTextWidget/RichTextWidget';
import { ThemeColorSwatchWidget } from '../components/ThemeColorSwatchWidget/ThemeColorSwatchWidget';

export default function install(config: ConfigType) {
  config.registerDefaultWidget(TextWidget);
  // Fields with choices or a vocabulary, without a more specific widget.
  config.registerWidget({ key: 'choices', definition: SelectWidget });

  config.registerWidget({
    key: 'id',
    definition: { recurrence: RecurrenceWidget },
  });
  // The preview image of a page: picked or uploaded, and shown, like the
  // image of an image block. The backend asks for the object browser.
  config.registerWidget({
    key: 'id',
    definition: { preview_image_link: ImageRelationWidget },
  });
  config.registerWidget({ key: 'widget', definition: { date: DateWidget } });
  config.registerWidget({
    key: 'widget',
    definition: { textarea: TextareaWidget },
  });
  config.registerWidget({
    key: 'widget',
    definition: { datetime: DateTimeWidget },
  });
  config.registerWidget({
    key: 'type',
    definition: {
      boolean: BooleanWidget,
      array: ArrayWidget,
      number: NumberWidget,
      integer: NumberWidget,
    },
  });
  config.registerWidget({
    key: 'widget',
    definition: {
      select: SelectWidget,
      array: ArrayWidget,
      token: ArrayWidget,
      file: FileWidget,
      email: EmailWidget,
      password: PasswordWidget,
      url: UrlWidget,
    },
  });
  config.registerWidget({
    key: 'widget',
    definition: { align: AlignWidget },
  });
  config.registerWidget({
    key: 'widget',
    definition: { size: SizeWidget },
  });
  config.registerWidget({
    key: 'widget',
    definition: { width: WidthWidget },
  });
  config.registerWidget({
    key: 'widget',
    definition: { image: ImageWidget },
  });
  // The Theme of a block: one of `config.blocks.themes`.
  config.registerWidget({
    key: 'widget',
    definition: { themeColorSwatch: ThemeColorSwatchWidget },
  });
  config.registerWidget({
    key: 'factory',
    definition: {
      'Relation List': ObjectBrowserWidget,
      // File and image fields store the file itself, such as the file of a
      // File, the image of an Image, or a lead image. The `image` widget
      // is for fields that store the URL of an image.
      File: FileWidget,
      Image: FileWidget,
      // The HTML of a rich text field, such as the text of a page.
      'Rich Text': RichTextWidget,
    },
  });
  config.registerWidget({
    key: 'widget',
    definition: {
      object_browser: ObjectBrowserWidget,
      richtext: RichTextWidget,
    },
  });
  config.registerWidget({
    key: 'widget',
    definition: {
      querystring: QuerystringWidget,
    },
  });
  // The settings of the search block.
  config.registerWidget({
    key: 'widget',
    definition: {
      search_filters: SearchFiltersWidget,
      search_order: SearchOrderWidget,
      search_results: SearchResultsWidget,
    },
  });
  // The live preview of the listing blocks in the editor.
  config.registerUtility({
    name: 'default',
    type: 'useQuerystringResults',
    method: useQuerystringResults,
  });
  // The indexes of the site, for the filters in the preview of the search block.
  config.registerUtility({
    name: 'default',
    type: 'useQuerystringIndexes',
    method: useQuerystringIndexesUtility,
  });
  // Looks up an item of the site, such as a teaser's target to refresh it.
  config.registerUtility({
    name: 'default',
    type: 'fetchContentItem',
    method: fetchItemAtPath,
  });
  config.registerWidget({
    key: 'widget',
    definition: {
      object: ObjectWidget,
      object_list: ObjectListWidget,
    },
  });
  config.registerWidget({
    key: 'vocabulary',
    definition: {
      'plone.app.vocabularies.Catalog': ObjectBrowserWidget,
    },
  });

  return config;
}
