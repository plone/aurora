---
myst:
  html_meta:
    "description": "The core widgets of Plone Aurora's forms: what they are registered for, the value they read and write, and their widget options"
    "property=og:description": "The core widgets of Plone Aurora's forms: what they are registered for, the value they read and write, and their widget options"
    "property=og:title": "Core widgets"
    "keywords": "Plone Aurora, forms, widgets, widget options, extraFields, object browser, image widget, select, vocabulary, tags, file upload, block schema, object, object list, object_list"
---

(core-widgets-label)=

# Core widgets

This page lists the widgets that `@plone/cmsui` registers for its forms: the content forms, the control panels, and the block settings.
For each widget, it gives what the widget is registered for, the value it reads and writes, and its widget options.

Every widget takes the widget contract, `FormWidgetProps`.
For the concepts, see {ref}`form-fields-controls-and-widgets-label`.

## Widget options

A widget option is a key of a field's schema that the form doesn't understand itself.
The form passes it to the widget as a prop, unchanged.
Set widget options in a block schema, or in a content type's schema with the `widgetProps` of `frontendOptions`.

```ts
const blockSchema = {
  // ...
  properties: {
    size: {
      title: 'Size',
      widget: 'size',
      // A widget option of the size widget.
      actions: ['s', 'l'],
    },
  },
};
```

## Overview

| Widget | Registered for | Value |
| --- | --- | --- |
| `TextWidget` | the default widget | a string |
| `TextareaWidget` | `widget: 'textarea'` | a string, which can span several lines |
| `EmailWidget` | `widget: 'email'` | an email address |
| `PasswordWidget` | `widget: 'password'` | a password |
| `UrlWidget` | `widget: 'url'` | an absolute URL |
| `NumberWidget` | `type: 'number'`, `type: 'integer'` | a number, or `null` |
| `BooleanWidget` | `type: 'boolean'` | a boolean |
| `SelectWidget` | the choices widget: fields with `choices` or a `vocabulary`, `widget: 'select'` | the token of the chosen option, or `null` |
| `ArrayWidget` | `type: 'array'`, `widget: 'array'`, `widget: 'token'` | a list of tokens |
| `DateWidget` | `widget: 'date'` | an ISO date, `YYYY-MM-DD`, or `null` |
| `DateTimeWidget` | `widget: 'datetime'` | an ISO 8601 date and time in UTC, such as `2026-10-09T10:00:00Z`, or `null` |
| `AlignWidget` | `widget: 'align'` | the chosen action, such as `left` |
| `SizeWidget` | `widget: 'size'` | the chosen action, such as `m` |
| `WidthWidget` | `widget: 'width'` | the chosen action, such as `full` |
| `FileWidget` | `factory: 'File'`, `factory: 'Image'`, `widget: 'file'` | the file, or `null` |
| `ImageWidget` | `widget: 'image'` | the image's URL, an app path for site content, or `null` |
| `ObjectBrowserWidget` | `widget: 'object_browser'`, `factory: 'Relation List'`, `vocabulary: 'plone.app.vocabularies.Catalog'` | a list of the selected items |
| `QuerystringWidget` | `widget: 'querystring'` | a query object |
| `ObjectWidget` | `widget: 'object'` | an object with the fields of its schema |
| `ObjectListWidget` | `widget: 'object_list'` | a list of objects with the fields of their schema, each with an `@id` |
| `RecurrenceWidget` | the `recurrence` field | an RFC 5545 recurrence rule, or `null` |

## Text widgets

`TextWidget` is the default widget: it renders any field that no other widget is registered for.
`TextareaWidget` renders multi-line text, such as the summary of a page.
Neither has widget options.

## Input widgets: `EmailWidget`, `PasswordWidget`, and `UrlWidget`

Text inputs for an email address, a password, and a URL.
On a phone, they show the keyboard for their kind of text.
The browser doesn't fill a password field in with the editor's own password.
None has widget options.

The form checks that the value of a field with `widget: 'email'` or `widget: 'url'` is an email address or a URL, see {ref}`validate-form-fields-label`.

## `NumberWidget`

A number input, with buttons to step the value up and down.
It shows the number in the editor's locale.
The value is a number, or `null` when the editor empties the field.

It reads the schema's `minimum` and `maximum`: the buttons stop there, and a number out of range is brought back within it.
An `integer` field takes whole numbers only.

## `SelectWidget`

A select, where the editor picks one option.
It is the choices widget: it renders the fields with `choices` or a `vocabulary` for which no more specific widget is registered.
The value is the token of the chosen option.

The options are the schema's `choices`, or all the terms of the field's vocabulary, which the widget loads from the site.
An optional field also has a "No value" option, which empties the field.

The content API sends some values as a term, an object with its token and its title, such as `{ "token": "en", "title": "English" }`.
The widget reads a term, and writes its token.

## `ArrayWidget`

A list of tokens, such as the tags of a page.
The editor types a token and presses {kbd}`Enter` to add it, and removes a token from the list.
The value is the list of tokens.

The schema's `items` decide which tokens are valid:

-   With `choices` or a `vocabulary` in `items`, the editor picks the tokens from those options only.
-   Otherwise, the editor can add any token.
    A vocabulary in the field's `widgetOptions`, such as the keywords of the `subjects` field, suggests tokens as the editor types.

The widget loads the suggestions from a vocabulary in the content API's default batch: the first terms whose title matches what the editor types.

```ts
days: {
  title: 'Days',
  type: 'array',
  items: {
    choices: [
      ['MO', 'Monday'],
      ['TU', 'Tuesday'],
    ],
  },
},
```

Like `SelectWidget`, it reads a list of terms, and writes a list of tokens.

## `BooleanWidget`

A checkbox.
Without a stored value, it shows the schema's `default`.

## Date widgets

`DateWidget` reads and writes a date without a time, in the `YYYY-MM-DD` form that the content API stores.
`DateTimeWidget` reads an ISO 8601 date and time, shows it in the editor's time zone, and writes it in UTC.
Both convert between these strings and the date values of the Quanta date controls with the date helpers of `@plone/cmsui`.
To write your own date widget, see {ref}`work-with-dates-in-widgets-label`.

## Pickers: `AlignWidget`, `SizeWidget`, and `WidthWidget`

A row of icon buttons, where the editor picks one action.
Without a stored value, the schema's `default` is selected.

`actions`
:   The actions to offer, in order.
    The defaults are `left`, `right`, `center`, and `full` for alignment; `s`, `m`, and `l` for size; and `narrow`, `default`, `layout`, and `full` for width.

`actionsInfoMap`
:   The icon and the label of each action, by action, to add actions or change the default ones.
    For the size picker, the icon is a short text, such as `S`.

```ts
align: {
  title: 'Alignment',
  widget: 'align',
  actions: ['left', 'center', 'right'],
},
```

## `FileWidget`

Picks a file for a field that stores a file, such as the file of a File, the image of an Image, or the lead image of a page.
The editor chooses a file, or drops it on the widget.
The widget shows the file's name and size, and a preview of an image.

The value is the file, as the content API sends and receives it.
A new file has its content encoded in base64:

```json
{
  "data": "iVBORw0KGgo…",
  "encoding": "base64",
  "content-type": "image/png",
  "filename": "photo.png"
}
```

A stored file comes with its `download` URL instead, and the widget leaves it as it is.
Removing the file sets the value to `null`.

A field with the `Image` factory only takes images.

## `ImageWidget`

Picks an image: from the site with the object browser, by uploading a file, or by entering a URL.
Its value is the image's URL.
For an image of the site, it's an app path, such as `/news/photo.jpg`.
It is for the fields that store the URL of an image, such as the image block's `url`.
A field that stores the image itself uses `FileWidget`.

The widget browses the site from where the form is, and uploads to the form's container.
See {ref}`form-fields-controls-and-widgets-label` for how a widget learns where the form is.

`extraFields`
:   The details of a picked image to also store, each in the form field of the same name: `image_field`, `image_scales`, and `title`.
    When the editor picks an image of the site, the widget writes those details to the listed fields, in the same change as the field's own value.
    An uploaded image only has a `title`, and an entered URL has no details: the other listed fields are cleared, so they never describe a previous image.

    Use it when another field of the form must describe the picked image.
    For example, the image block stores the field and the scales of its image next to its URL, to render it with responsive scales:

    ```ts
    url: {
      title: 'Image URL',
      widget: 'image',
      extraFields: ['image_field', 'image_scales'],
    },
    ```

    Without `extraFields`, the widget only writes its own value.

`hideLinkPicker`, `hideObjectBrowserPicker`, and `restrictFileUpload`
:   Hide the URL input, the object browser button, or the upload button.

`objectBrowserPickerType`
:   How the object browser selects: `single` (the default), `multiple`, or `image`.

`placeholderLinkInput`
:   The placeholder of the URL input.

`imageSize`
:   The scale of the preview, such as `teaser`, the default.

`currentPath` and `uploadPath`
:   Where to browse from, and where to upload to, instead of where the form is.

## `ObjectBrowserWidget`

Picks site content: for example, the related items of a page, or the target of a link.
Its value is a list of the selected items.
Each item is an object with the attributes listed in `selectedItemAttrs`, such as `{ "@id": "/news/my-page", "title": "My page" }`.

The browser starts from where the form is.

`mode`
:   `multiple`, the default, to select several items, or `single` to select one.

`selectedItemAttrs`
:   The attributes to keep of each selected item.
    The default is `@id`, `title`, `description`, `@type`, and `UID`.

`widgetOptions.pattern_options`
:   The options a relation field sends from the backend, such as `selectableTypes`, the content types the editor can select, and `maximumSelectionSize`.

`allowExternals`
:   With a single selection, adds a URL input to type or paste a link instead of browsing.
    A path or a URL of the site, of the backend or of the frontend, selects that item with all its metadata.
    Any other URL selects an external link, `{ "@id": "https://plone.org/", "title": "plone.org" }`.
    A URL without its scheme gets `https://`.

`variant`
:   `field`, the default, or `placeholder` for the picker of an empty block placeholder, like the image block's: a round folder button that opens the browser, and the URL input if `allowExternals` is set.
    The teaser block uses it.

```{note}
Block schemas ported from Volto may set the `link` or `image` mode.
`ObjectBrowserWidget` selects one item for them, and only images for `image`.
```

## `QuerystringWidget`

Builds a catalog query, for example for a listing.
Its value is an object with the query's criteria, and its sorting and size.

```json
{
  "query": [
    { "i": "portal_type", "o": "plone.app.querystring.operation.selection.any", "v": ["News Item"] }
  ],
  "sort_on": "effective",
  "sort_order": "descending",
  "limit": 10
}
```

(object-widget-label)=

## `ObjectWidget`

Edits an object whose fields a schema describes, such as a link with a title and a target.
Each field of the object gets the widget its own schema asks for.
Its value is the object, such as `{ "title": "Read more", "href": "/news" }`, or `null`.

In a form, the fields of the object are fields of the form, at `<name>.<field>`.
The form validates and saves them with the other fields.

`schema`
:   The schema of the object, with `fieldsets`, `properties`, and `required`, as in Volto.
    It can also be a function that builds the schema from the widget's props.
    In a block schema, set it as the field's `schema`.
    In a content type's schema, set it in the `widgetProps` of `frontendOptions`.

`schemaName`
:   The name of a registered `schema` utility that builds the schema.
    It wins over `schema`.

`schemaEnhancer`
:   A function that changes the schema from the object's values, `({ schema, formData, t }) => schema`.

```ts
const blockSchema = {
  // ...
  properties: {
    cta: {
      title: 'Call to action',
      widget: 'object',
      schema: {
        title: 'Link',
        fieldsets: [{ id: 'default', title: 'Default', fields: ['title', 'href'] }],
        properties: {
          title: { title: 'Title' },
          href: { title: 'Target' },
        },
        required: ['title'],
      },
    },
  },
};
```

(object-list-widget-label)=

## `ObjectListWidget`

Edits a list of objects whose fields a schema describes, such as the actions of a site, or its social links.
Its value is the list of objects, as Volto's `object_list` widget stores it.
Each object has an `@id`, a UUID that keys it while the list is reordered.
The widget gives one to every object that has none.

```json
[
  { "@id": "9f0c6a3e-4b1d-4f0e-9a43-2c6f0a1b7d55", "title": "Sitemap", "href": "/sitemap" },
  { "@id": "1b77d2c4-8e5f-4a3b-b2c1-7d9e0f6a4c33", "title": "Contact", "href": "/contact" }
]
```

The widget has two layouts.

`accordion`
:   The default.
    Each item is a row with its title and a summary.
    An item opens to edit its fields in place, as fields of the form at `<name>.<index>.<field>`.
    Use it where items are few, such as in the block settings.

`table`
:   Each item is a row of the `columns` you choose.
    An item opens in a dialog, a bottom sheet on phones, which edits a draft of the item.
    Save validates the draft with the item schema, and only then writes it to the list.
    Cancel throws the draft away.
    Where the table has no room, such as in the sidebar, its rows become a list.
    Use it where the list is long or the order matters, such as social links.

Items reorder by dragging their handle, with the mouse, touch, or keyboard.
While an item is open in the accordion, its fields take the pointer, so the items don't drag: close the item first, or use its menu.
The menu of each item moves it up or down, duplicates it, or removes it.
The widget asks before it removes an item.

The widget takes the widget options of `ObjectWidget` for the item schema: `schema`, `schemaName`, and `schemaEnhancer`, which it calls for each item.
The item schema's `title` names one item, such as `Action`, and its `addMessage` replaces the text of the add button.

`layout`
:   `accordion`, the default, or `table`.

`columns`
:   The table's columns: field names of the item schema.
    The default is every field.

`itemTitle`
:   The field that names an item in its row, in its menu, and in the remove dialog.
    The default is the item's `title`, or else its first field with a value.

`maxItems`
:   The most items the list can hold.
    The add and duplicate actions are disabled when it is full.

`expandedItem` and `onExpandedChange`
:   The `@id` of the open item, to control it from code, for example from a block that shows the item being edited.

`cells`
:   How the cells of a column render, by field name: `(value, item) => ReactNode`.
    A backend can't send functions, so set it from code, in a widget of your own that renders `ObjectListWidget`.

A backend picks the widget for a JSON field with `frontendOptions`:

```python
from plone.autoform import directives

directives.widget(
    "social_links",
    frontendOptions={
        "widget": "object_list",
        "widgetProps": {
            "schemaName": "socialLinks",
            "layout": "table",
            "columns": ["id", "title", "href"],
        },
    },
)
```

To show a column with more than text, such as a network by its icon, register a widget of your own that sets `cells`:

```tsx
import type { FormWidgetProps } from '@plone/types';
import { ObjectListWidget } from '@plone/cmsui/components/ObjectListWidget/ObjectListWidget';
import { NetworkIcon } from './NetworkIcon';

export function SocialLinksWidget(props: FormWidgetProps<any>) {
  return (
    <ObjectListWidget
      layout="table"
      columns={['id', 'title', 'href']}
      cells={{ id: (value) => <NetworkIcon network={String(value)} /> }}
      {...props}
    />
  );
}
```

The form validates the fields of each item with the item schema, along with the other fields.
When a submit fails on the fields of an item, the accordion opens the first item with errors, and the rows of the items with errors are marked.
In the table, the dialog also validates an item before it saves it.
See {ref}`validate-form-fields-label`.

## `RecurrenceWidget`

Edits the recurrence of an event in a dialog.
Its value is a recurrence rule in the iCalendar format (RFC 5545), such as `RRULE:FREQ=WEEKLY;BYDAY=MO`, or `null` when the event doesn't repeat.
It reads the event's `start` and `end` from the form, to offer the right days and end date.

(test-a-widget-label)=

## Test your widget against the contract

`@plone/cmsui` ships a test helper that checks a widget against the widget contract.
Run it for each widget you register.
It checks that the widget:

-   renders its label and description;
-   marks a required field;
-   shows its validation error when invalid, and only then;
-   renders without a value;
-   ignores the widget options it doesn't know;
-   reports a change with `onChange(value)`, if you tell it how to make one.

```ts
import { fireEvent, screen } from '@testing-library/react';
import { describeWidgetContract } from '@plone/cmsui/testing/widgetContract';
import { PhoneWidget } from './PhoneWidget';

describeWidgetContract('PhoneWidget', PhoneWidget, {
  // A valid value, as the content API stores it.
  value: '+49 89 1234567',
  // Optional: how an editor changes the value, and the value to expect.
  change: {
    perform: () =>
      fireEvent.change(screen.getByRole('textbox'), {
        target: { value: '+49 89 7654321' },
      }),
    expected: '+49 89 7654321',
  },
});
```

The options also take extra `props` for the widget, a `wrapper` for the providers it needs, and `skip`, to skip a check the widget doesn't pass yet.
`skip` takes a reason for each check, so the test report shows what is missing.

```ts
describeWidgetContract('MapWidget', MapWidget, {
  value: { lat: 48.14, lng: 11.58 },
  skip: { required: 'The map has no required state yet.' },
});
```

The core widgets run the same checks, in {file}`packages/cmsui/config/widgets.contract.test.tsx`.

