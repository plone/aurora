---
myst:
  html_meta:
    "description": "Inventory of the @plone/quanta components and how each one relates to React Aria's Tailwind starter"
    "property=og:description": "Inventory of the @plone/quanta components and how each one relates to React Aria's Tailwind starter"
    "property=og:title": "Quanta components"
    "keywords": "Plone Aurora, Quanta, @plone/quanta, React Aria, React Aria Components, Tailwind starter, components"
---

(quanta-components-label)=

# Quanta components

`@plone/quanta` is the Quanta design system for the Plone Aurora CMS UI.
Its components are built on [React Aria Components](https://react-aria.adobe.com/) (RAC), and styled with Tailwind.

This page lists every Quanta component, and how it relates to React Aria's official Tailwind starter.
It's the inventory for aligning Quanta with React Aria 1.22, tracked in [plone/aurora#275](https://github.com/plone/aurora/issues/275).
While that work is in progress, the {guilabel}`Changes needed` column says what each component still needs.

## The reference: React Aria's Tailwind starter

React Aria's docs build their examples on the Tailwind starter.
Quanta follows the starter at the tag matching its RAC version:

-   Version: `react-aria-components@1.22.1`
-   Source: [`starters/tailwind/src`](https://github.com/adobe/react-spectrum/tree/react-aria-components%401.22.1/starters/tailwind/src)

When Quanta updates RAC, compare the starter between the old and the new tag, and apply the API changes to the matching Quanta components.

## Rules

-   **Same API as the starter.**
    A Quanta component that has a counterpart in the starter has the same exports and props.
    Its documentation is React Aria's.
-   **Quanta's look.**
    Quanta keeps its own styles, markup and design tokens.
    Don't copy the starter's class names or DOM.
    The visual regression tests in `packages/quanta/acceptance/visual/` check that the look doesn't change.
-   **Not a full mirror.**
    Quanta doesn't have every starter component.
    Starter components are added when something needs them.
-   **Extensions.**
    A component that has no counterpart in the starter, or isn't covered by React Aria's docs, is an extension.
    Extensions live next to the other components, and are documented in the Plone docs.
-   **Plone-specific components stay as they are.**
    Some components have a Plone-specific API.
    They only change when the RAC API forces it.
-   **Extras.**
    A Quanta-only export or prop that the monorepo uses is kept, and documented as an extra.
    An unused one is removed.

## Status values

`aligned`
:   Same exports and props as the starter.

`API changes`
:   Needs changes to match the starter.

`Plone-specific`
:   Keeps its own API.
    Only changes when the RAC API forces it.

`extension`
:   No counterpart in the starter.

## Fields and dates

RAC 1.18 deprecated `Checkbox`, `Radio` and `Switch` in favor of `CheckboxField` + `CheckboxButton`, `RadioField` + `RadioButton`, and `SwitchField` + `SwitchButton`.
The starter's `Checkbox`, `Radio` and `Switch` are built on the new APIs, and add `description` and `errorMessage` conveniences.
Quanta keeps the RAC `*Field` parts as the reference for hand-written forms.

| Component | Starter | Status | Notes |
| --- | --- | --- | --- |
| `Label`, `Description`, `FieldError`, `FieldGroup`, `Input`, `fieldBorderStyles`, `fieldGroupStyles` | `Field.tsx` | `aligned` | |
| `inputStyles`, `TextArea` | none | extra | Used by `TextField` and `TextAreaField`. |
| `TextField` | `TextField.tsx` | `aligned` | |
| `TextAreaField` | none | `extension` | The starter covers multiline text with `TextField`. |
| `Checkbox` | `Checkbox.tsx` | `aligned` | Built on `CheckboxField` + `CheckboxButton`. `className` styles the label. |
| `CheckboxGroup` | `CheckboxGroup.tsx` | `aligned` | |
| `ColorSwatch` | `ColorSwatch.tsx` | `aligned` | |
| `ColorSwatchPicker`, `ColorSwatchPickerItem` | `ColorSwatchPicker.tsx` | `aligned` | |
| `RadioGroup`, `Radio` | `RadioGroup.tsx` | `aligned` | `Radio` is built on `RadioField` + `RadioButton`. |
| `CustomRadio` | none | `extension` | A radio rendered as a toggle button, built on `RadioField` + `RadioButton`. Used by the pickers. |
| `Switch` | `Switch.tsx` | `aligned` | Built on `SwitchField` + `SwitchButton`. |
| `NumberField` | `NumberField.tsx` | `aligned` | |
| `SearchField` | `SearchField.tsx` | `aligned` | The starter's clear button is a `FieldButton`. Quanta uses its own `Button`. |
| `Form` | `Form.tsx` | `aligned` | |
| `DateField` | `DateField.tsx` | `aligned` | |
| `DateInput` | `DateField.tsx` | `aligned` | The starter keeps it in `DateField.tsx`. |
| `TimeField` | `TimeField.tsx` | `aligned` | |
| `Calendar`, `CalendarGridHeader` | `Calendar.tsx` | `aligned` | |
| `DatePicker` | `DatePicker.tsx` | `aligned` | Takes date values, see {ref}`quanta-dates-label`. `resettable` (default `true`) is an extra: it shows a button that clears the value. |
| `DateTimePicker` | none | `extension` | A `DatePicker` with minute granularity, which fills in the current time when you first pick a day. |

## Collections

| Component | Starter | Status | Notes |
| --- | --- | --- | --- |
| `ListBox`, `ListBoxItem`, `DropdownItem`, `DropdownSection`, `itemStyles`, `dropdownItemStyles` | `ListBox.tsx` | `aligned` | |
| `Select`, `SelectItem`, `SelectSection` | `Select.tsx` | `aligned` | `SelectSection` takes `title` and `items`. |
| `SelectItemObject`, optional `children`, `labelClassnames` | none | extra | Without `children`, `Select` renders `SelectItemObject` items by their `label`. Used by the `cmsui` widgets and the `contents` modals. |
| `ComboBox`, `ComboBoxItem`, `ComboBoxSection` | `ComboBox.tsx` | `aligned` | Takes `selectionMode="multiple"`. Shows "No results found" when nothing matches. |
| `GridList`, `GridListItem`, `GridListHeader` | `GridList.tsx` | `aligned` | `GridListItem` also merges a `className`. |
| `Table`, `TableHeader`, `Column`, `TableBody`, `Row`, `Cell` | `Table.tsx` | `Plone-specific` | Keeps the drag column header and width props. A `Column` whose content isn't text, like a menu button, isn't wrapped in the truncated label, so the control keeps its size and focus ring, and takes the keyboard focus. Styled after the contents table: no border, white header, 60 px rows. It has no maximum height: add one with `className`, such as `max-h-80`, to scroll the rows under the sticky header. `TableFooter` can be added when needed. |
| `TagGroup`, `Tag` | `TagGroup.tsx` | `aligned` | |
| `Menu`, `MenuItem`, `MenuSection`, `MenuSeparator`, `MenuTrigger`, `SubmenuTrigger` | `Menu.tsx` | `aligned` | `MenuSection` takes `title` and `items`. `Menu`, `MenuItem`, `MenuSection` and `MenuSeparator` also merge a `className`. `MenuItem` draws its focus ring inside, like the other collection items, so a sticky `MenuSection` title can't cover it. |
| `MultiSelect` | none | `extension` | Selects several items, shown as tags. Built on `ComboBox` and `TagGroup`. The starter's `TokenField` is a different component (free text with tokens). |

## Overlays

| Component | Starter | Status | Notes |
| --- | --- | --- | --- |
| `Popover` | `Popover.tsx` | `aligned` | |
| `Dialog`, `Heading` | `Dialog.tsx` | `aligned` | |
| `DialogTrigger` | none | extra | Re-exported from RAC. Used by `cmsui` (ImageWidget, ObjectBrowserTrigger). |
| `Modal` | `Modal.tsx` | `aligned` | At most 600 px wide (or 90% of the viewport). To change it, set the `--modal-max-width` custom property in its `className`, for example `className="[--modal-max-width:360px]"`. Also merges a `className`. |
| `Tooltip` | `Tooltip.tsx` | `aligned` | |
| `Sheet` | `Sheet.tsx` | `aligned` | A full-height side panel on the left or right, flush with the edge. See {ref}`quanta-side-panel-label`. |

## Navigation and structure

| Component | Starter | Status | Notes |
| --- | --- | --- | --- |
| `Tabs`, `TabList`, `Tab`, `TabPanels`, `TabPanel` | `Tabs.tsx` | `aligned` | `TabList`'s `variant` (`underline` or `segmented`) is an extra. `TabPanels` is optional: it animates the panels' height and cross-fades them. See {ref}`quanta-tabs-label`. |
| `Accordion`, `AccordionItem`, `AccordionItemTrigger`, `AccordionPanel` | `Disclosure.tsx`, `DisclosureGroup.tsx` | `Plone-specific` | Keeps its names. |
| `Breadcrumbs`, `Breadcrumb` | `Breadcrumbs.tsx` | `Plone-specific` | Takes Plone items (`@id`, `title`) and a `root` item. |
| `Button` | `Button.tsx` | `Plone-specific` | Keeps all of Quanta's variants. Shows a spinner when `isPending`. See {ref}`quanta-button-label`. |
| `Link` | `Link.tsx` | `Plone-specific` | Keeps the `asButton` prop. |
| `Toolbar` | `Toolbar.tsx` | `aligned` | Toggle button groups inside it follow its orientation. |
| `ToggleButton` | `ToggleButton.tsx` | `aligned` | |
| `ToggleButtonGroup` | `ToggleButtonGroup.tsx` | `aligned` | Shown as one segmented control. |
| `ProgressBar` | `ProgressBar.tsx` | `aligned` | `hideValue` is an extra. |
| `Separator` | `Separator.tsx` | `aligned` | |
| `DropZone`, `Text` | `DropZone.tsx` | `aligned` | |

## Extensions

These components have no counterpart in the starter.

| Component | What it is | Used by |
| --- | --- | --- |
| `SizePicker`, `AlignPicker`, `WidthPicker` | Block settings pickers, built on `RadioGroup` and `CustomRadio`. | `cmsui` (PickerWidgets) |
| `DateTimePicker` | Date and time picker with a reset button, which fills in the current time on first pick. | `contents` (PropertiesModal), `cmsui` (DateTimeWidget) |
| `TextAreaField` | Multiline text field. | `cmsui` (TextareaWidget) |
| `MultiSelect` | Selects several items from a list, shown as tags, optionally with new values typed by the editor. | `cmsui` (ArrayWidget) |
| `Container` | Layout container with width variants. | `contents`, `cmsui` and `publicui` routes |
| `Spinner` | Loading indicator. | none |
| `Badge` | Small pill label, with a `color`: `primary` (default), `warning`, `success` or `danger`. | `controlpanels` (UndoControlPanel) |
| `Pagination` | Page navigation for a batched listing, with previous and next buttons. Pages start from 0. | `contents` (ContentsTable) |
| `CustomRadio` | Radio rendered as a toggle button. | the pickers |
| `TabPanelCarousel` | Lays tab panels side by side, so they can be swiped on narrow touch screens. Based on React Aria's swipeable tabs example. See {ref}`quanta-tabs-label`. | `cmsui` (SchemaFieldsets) |
| `ModalSheet` | A modal dialog that is a `Modal` on wide screens and becomes a bottom sheet below the `md` breakpoint. Built on `Modal` and `Sheet`. See {ref}`quanta-side-panel-label`. | none |

The deprecated `SizeWidget`, `AlignWidget` and `WidthWidget` aliases of the pickers aren't used, and can be removed.

## Starter components that Quanta doesn't have

Quanta adds these when something needs them:

-   Overlays: `AlertDialog`, `Toast` (Plone Aurora's toast lives in `@plone/layout`)
-   Collections: `Tree`, `NavigationTree`, `CommandPalette`, `TokenField`
-   Dates: `RangeCalendar`, `DateRangePicker`
-   Controls: `Meter`, `Slider`, `FieldButton`
-   Color: `ColorArea`, `ColorField`, `ColorPicker`, `ColorSlider`, `ColorThumb`, `ColorWheel`

## Decisions

(quanta-button-label)=

### Button

The starter's `Button` has `variant` values `primary` (default), `secondary`, `destructive` and `quiet`.
Quanta's has `neutral` (default), `primary`, `destructive` and `icon`, plus `accent` and `size`.
Quanta keeps all of its variants, because they are its look.

React Aria's `isPending` prop marks a button whose action is in progress, such as a {guilabel}`Save` button while the request runs.
The button ignores presses, stays focusable, and tells screen readers that the action is in progress.
Like the starter's, Quanta's `Button` then shows a spinner in place of its label.
It only does when you pass `isPending`, so buttons look the same otherwise.

(quanta-dates-label)=

### Dates

Quanta's date controls take and return React Aria's date values (`DateValue`), like the starter's, and as React Aria's docs describe.
`@plone/quanta` doesn't know about Plone's data formats.

Plone's content API stores dates as ISO strings: `YYYY-MM-DD` for dates, and UTC date-times.
The widgets in `@plone/cmsui` convert them to date values and back, and decide the time zone policy: store UTC, show the browser's local time.
The conversion helpers live in `@plone/cmsui`, next to the date widgets, and `@plone/contents` uses them too.

(quanta-tabs-label)=

### Tabs

Quanta's tabs follow the starter: the selected tab has a `SelectionIndicator` that slides to the next selected tab, the tab list scrolls sideways when its tabs don't fit, and `TabPanels` animates the height of the panels.

`TabList` takes a `variant`, an extra:

-   `underline`, the default, for a set of views, such as the fieldsets of a form.
    The selected tab is in Quanta's primary color, with a line under it, or beside it in a vertical list.
-   `segmented`, for a switch between a few modes of the same page, such as the editor's {guilabel}`Blocks` and {guilabel}`Metadata`.
    The selected tab is a raised chip on a gray track.

The two looks don't compete, so a `segmented` switch can sit above `underline` tabs, as in the content editor.

`TabPanelCarousel` is an extension, based on React Aria's [swipeable tabs example](https://react-aria.adobe.com/examples/swipeable-tabs).
It lays the panels side by side.
Below Tailwind's `md` breakpoint, on touch screens, the panels can be swiped, and snap into place.
The selected tab's indicator follows the swipe, and the tab is selected when the swipe ends.
On other screens, selecting a tab shows its panel with a short fade.
The carousel takes the height of the selected panel, and never makes its container wider.

Render it as a direct child of `Tabs`, after the `TabList`, and give every `TabPanel` `shouldForceMount`.
React Aria makes the panels that aren't selected `inert`, so they can't take focus: select a panel before you focus one of its fields.

```tsx
<Tabs>
  <TabList aria-label="Fieldsets">
    <Tab id="default">Default</Tab>
    <Tab id="dates">Dates</Tab>
  </TabList>
  <TabPanelCarousel>
    <TabPanel id="default" shouldForceMount>…</TabPanel>
    <TabPanel id="dates" shouldForceMount>…</TabPanel>
  </TabPanelCarousel>
</Tabs>
```

(quanta-side-panel-label)=

### Side panel

Quanta's side panel is the starter's `Sheet`, built on React Aria's `Sheet` API, with Quanta's styles.
It replaces the `Drawer` from `feat/quanta-controls`, which was never released.
Use `DialogTrigger` to open it, and React Aria's `position` prop to choose the edge.

On desktop, a `Sheet` with `position="right"` works like a drawer: it slides in from the edge, dims the page, keeps the focus inside, and closes on an outside click or {kbd}`Esc`.
On touch devices it can also be swiped away, and it supports snap points and stacked sheets.
A handle indicates the swipe direction and is hidden when `preventDismissal` is set or a nested sheet is open.
`position` also accepts `start` and `end`, which follow the text direction.

The starter styles the side positions as a rounded, inset card 300 pixels wide.
Quanta styles them as a full-height panel, flush with the edge.
`Sheet` needs its own keyframes (`Sheet.css`), which Quanta bundles in its CSS.

A `Sheet` with `position="center"` reads as a modal, so it shows no handle.

`ModalSheet` is for dialogs that should be a modal on desktop and a bottom sheet on phones.
It takes the same props as `Sheet`, and `position` sets where it appears on wide screens, `center` by default.
Centered, it's a `Modal`, which appears in place: a centered sheet can only slide in from an edge.
It's at most 600 pixels wide, or 90% of the viewport, like any `Modal`.
To change it, set the `--modal-max-width` custom property in its `className`, for example `className="[--modal-max-width:360px]"` for a confirmation.
Use a string `className` only for that: it applies to the modal on wide screens, and to the sheet's overlay on phones.
Below Tailwind's `md` breakpoint (`48rem`), it always opens from the bottom and can be swiped away.
It keeps the position it opened with until it closes, even if the screen is resized or rotated.
