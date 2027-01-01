# @plone/editor Release Notes

<!-- Do *NOT* add new change log entries to this file.
     Instead create a file in the news directory.
     For helpful instructions, see:
     https://6.docs.plone.org/contributing/index.html#change-log-entry
-->

<!-- towncrier release notes start -->

## 1.0.0-alpha.41 (2027-01-01)

### Feature

- Marked each top-level block with `data-theme-previous` and `data-theme-next`, which tell whether the block theme changes from the block before it or to the block after it. @sneridagh [#668](https://github.com/plone/aurora/issues/668)

### Bugfix

- Added `migrateVoltoTextBlock`, which gives the theme of a text block of Volto to its nodes. The migration of lists keeps the theme for each item. @sneridagh [#660](https://github.com/plone/aurora/issues/660)
- An indented block sets its indent as `--block-indent` too, and its margin can be turned off with `--block-indent-margin`, so the band of its block theme can reach the edge. @sneridagh 

### Internal

- Kept the usual room around blocks with a theme in the comparison of two versions. @sneridagh [#668](https://github.com/plone/aurora/issues/668)

## 1.0.0-alpha.40 (2027-01-01)

### Feature

- Added migrations to Plate.js nodes for the grid, table, table of contents and description blocks of Volto, and for the accordion block of `@eeacms/volto-accordion-block`. The editor shows a placeholder for a Plone block that isn't registered, instead of nothing. @sneridagh [#657](https://github.com/plone/aurora/issues/657)

### Internal

- Fixed a flaky acceptance test, which saves a page that Volto made. @sneridagh [#672](https://github.com/plone/aurora/issues/672)

## 1.0.0-alpha.39 (2026-12-24)

### Feature

- Added `PlateDiff`, which shows what changed between two versions of a Plate document in the document itself, with `@platejs/diff`. @sneridagh [#120](https://github.com/plone/aurora/issues/120)
- Added the Catalan, German, Spanish and Brazilian Portuguese translations, and completed the Italian ones. @sneridagh 

## 1.0.0-alpha.38 (2026-12-24)

### Feature

- Applied the `schemaEnhancer` of a Plone block and of its selected variation to its settings schema and its style fields. Added a `schemaEnhancer` for Plate.js blocks, in `config.blocks.plateBlocksConfig`. @sneridagh [#571](https://github.com/plone/aurora/issues/571)
- Added a rich text editor for the rich text fields of content: the `richtext-editor` preset and the `RichTextEditor` component, with a fixed toolbar, and the `htmlToValue` and `valueToHtml` functions, which convert the HTML of a rich text field to a Plate value and back. @ericof [#600](https://github.com/plone/aurora/issues/600)
- Added block variations: a Plone block with more than one variation has a "Variation" field in its settings, and its `view` and `edit` get the selected variation, or the default one, as `variation`. @sneridagh [#613](https://github.com/plone/aurora/issues/613)
- Added a list of the editor's keyboard shortcuts, which ⌘/ or Ctrl+/ opens, and a button in the toolbars and the block menu. The tooltips of the toolbar buttons, the "Turn into" menu and the block menu show the shortcut of each action, with the keys of the user's platform, read from the editor's plugins. Added a button that opens the list to the settings of a text block, at the bottom of the sidebar. Added the shortcuts of the numbered, bulleted and to-do lists: ⌘⌥7, ⌘⇧8 and ⌘⇧9, or Ctrl+Alt+7, Ctrl+Shift+8 and Ctrl+Shift+9. @sneridagh 
- Added insert points between the blocks of the page and of the columns of a grid, shown on hover (and around the selected block on touch screens), and one that always shows under the last block of the page: a line with a round + in its middle, which opens a block chooser with a filter. The chooser offers the most used blocks first (`mostUsed` in a block's configuration, or in an item of the slash menu), then the Plone blocks. The page changes only once a block is chosen, and the other blocks move to make room for it. The panels of an accordion use the same insert points, instead of a "+ Block" button, and "+ Panel" looks and moves like them. @sneridagh 
- Added the `singleBlock` option to the grid, so each column holds either one Plone block, or text, as in Volto: an empty column only has a + button that opens the block chooser. It's off by default. @sneridagh 
- Every block offers a Theme, one of `config.blocks.themes`: Plone blocks, the Plate.js blocks of `config.blocks.plateBlocksConfig` (paragraphs, headings, tables…), and the accordion and the grid. The settings render the Theme in the Appearance section after the block's own, with `LayoutAndAppearance`, which renders the width, the alignment and the size in a Layout section too, taken out of the block's fieldsets with `withoutLayoutAndAppearance`. The grid's Headline comes first in its settings, and its gap and stacking are in its Columns section, and paragraphs and headings also have their Theme in the editor toolbar: a button with the current theme, which opens a short list of the themes and sets the theme of all the selected blocks. The picker shows the themes as swatches, previews a theme on hover or keyboard focus, marks the default, offers Reset to default, and says when a stored theme no longer exists. The theme is stored in the block's `theme` field, only when an editor chooses one, and painted by `@plone/layout`. The blocks inside an accordion or a grid take its theme: their settings show it, and lead to the container. A block config turns it off with `blockThemes: false`. @sneridagh 
- The "/" menu has the look and the sections of the block chooser: the most used blocks, the Plone blocks, the layout blocks and the text blocks. In both, the arrow keys go through every block in the order of the list, and `config.blocks.blocksOrder` sets that order. In the menu, the other blocks move to make room for the new one. @sneridagh 
- The sections of the block chooser and the "/" menu follow `config.blocks.groupBlocksOrder`, and each block is in the one that the `group` of its configuration says, as in Volto. @sneridagh 

### Bugfix

- Fixed the "/" menu in the columns of a grid: after a click on a text block, what was typed next was lost. @sneridagh 
- Fixed the cursor going to the block above when inserting a blockquote from the "/" menu. @sneridagh 
- Fixed the empty line that stayed above a table, an accordion, a grid or columns inserted from the "/" menu. @sneridagh 
- Fixed the filter of the slash menu, which dropped every typed key with `slate-react` 0.147, which `platejs` 53.5 brings to projects that install the packages. @sneridagh 
- Fixed the shortcut in the tooltip of the Strikethrough button, which showed ⌘⇧M instead of ⌘⇧X. @sneridagh 
- Fixed the shortcuts with Ctrl+Alt for keyboards that type characters with AltGr, such as "@" in a Spanish one: they no longer turn the block into a heading if the browser reports AltGr as Ctrl+Alt. @sneridagh 
- Fixed tooltips blocking clicks on their trigger while they slide in. In Firefox, a press on a block's drag grip landed on its "Drag to move" tooltip, and the editor dropped the block selection. Tooltip content now ignores pointer events. @MrTango 
- The frame of the selected Plone block goes around its content, at the block's width, and no longer includes the gap to the next block. @sneridagh 
- The placeholder of an empty line in the page is translated, like the one in accordion panels. @sneridagh 

## 1.0.0-alpha.37 (2026-12-10)

### Feature

- Added the `initialFocusPath` prop to `PlateEditor`, the path of the node where the cursor starts when the editor is created. @ericof [#591](https://github.com/plone/aurora/issues/591)

## 1.0.0-alpha.36 (2026-12-09)

### Bugfix

- Display callouts without an icon. @iRohitSingh 
- Fixed the new-line suggestion marker sitting higher than the suggested text next to it. @iFlameing 
- Fixed the table of contents so h4, h5 and h6 entries are indented too. @iFlameing 

## 1.0.0-alpha.35 (2026-12-06)

### Feature

- Accordion panels animate open and closed, in the published view and in the editor, unless the user prefers reduced motion. Closed panels are `hidden="until-found"` in the editor too, so find-in-page opens them. @Humanaice 
- Accordion panels can be moved, duplicated and deleted from their header, and moved with Alt+Shift+↑ or ↓ in their title. Deleting a panel shows a notification with an Undo action, which only undoes the deletion and closes when another change is made, and changes to the panels are announced to screen readers. `PlateEditor` takes a `notify` prop to show its notifications with the host app's toasts; without it, it renders a sonner toaster, and `toaster={false}` leaves it out when the host renders one. @Humanaice 
- Accordion panels now give the blocks inside them their container context, read with `useBlockContainer()`: the accordion's data, and the panel's position among its panels. @sneridagh 
- Added `InnerBlockSettingsHeader`, which shows a block's place in an accordion above its settings, and `useAccordionSettingsTarget`, for hosts that render block settings in their own sidebar. @Humanaice 
- Added the accordion and panel settings: a panels outline that reorders by drag and drop with the mouse or the keyboard, "Only one panel open at a time", and each panel's title, "Open when the page loads", link anchor (with a warning when another panel uses it) and actions. They open in a popover, or in the host's sidebar when `PlateEditor` gets a `settingsContainer`. Esc selects the level above: panel, accordion, nothing. @Humanaice 
- Added the accordion block: panels with a title that open and close, an option to keep only one panel open at a time, panels that open when the page loads and link anchors that open a panel. It works in any editor that uses the Plate presets, and its published view follows the WAI-ARIA accordion pattern. @Humanaice 
- Added the grid and column settings: the column count, layout presets, background, headline, gap, stacking and delete for the grid; the position, width and actions of a column. They show in the host's sidebar, or in a popover from the column handle. A new grid opens its settings, a press on a gap selects the grid, and Esc goes up from a column to the grid and the page. In the editor, the column with the caret or whose settings show stands out, and Tab from a column handle goes into its settings. @Humanaice 
- Added the grid block's data model and published view: a grid holds 1 to 4 columns of blocks, each with a width weight, and has an optional headline, a gap, and stacking on narrow widths. Plugin options set the most columns, the layouts, the allowed blocks and the overrides for the blocks inside. @Humanaice 
- Added the grid to the editor: "Grid" in the slash menu, the insert menu and Turn into, columns that hold the blocks a grid allows, an empty column hint, and keyboard rules that keep columns apart: Backspace and Delete never merge columns, the arrow keys move between them, and Mod+A selects the column, then the grid. @Humanaice 
- Any Plate node can declare a selection level in its `settings` plugin option: its label, its settings form, and where the caret goes when it is selected. Nodes that do get the shared selection levels: Esc selects the level above, a breadcrumb leads from the page to the selected block, and the settings show in the host's `settingsContainer` or in a popover. Blocks inside any container get their position and Move up, Move down and Delete. The accordion uses them. @Humanaice 
- Blocks inside a grid follow their column: images do not offer size or alignment and use the column's width. Stored values are kept and apply again when the block moves out of the grid. The grid's `blocksConfig` option replaces these rules per block type. Grid columns also give the blocks inside them their share of the width through `ColumnWidthContext`, so their images load a scale that fits the column. @Humanaice 
- Blocks inside an accordion follow its layout: images use the panel's full width. `enhanceInnerBlockSchema` removes the settings that don't apply there from a block's schema, so a block settings form can apply it; the rules are the accordion plugin's `innerBlockSchemaEnhancer` option. @Humanaice 
- Editors can insert an accordion from the slash menu, write its panel titles, add or insert panels, and open, close, expand or collapse panels while editing. Panels open and close independently while editing, and the title and content of a panel never merge on Backspace or Delete. @Humanaice 
- Gave every block settings view the same header, with the title first, then the breadcrumb and the hint, and restyled the settings sections like the folding fieldsets of the sidebar. Added `SettingsHeader` and `BlockSettingsHeader`. @sneridagh 
- Grid columns can be added from a + in the gaps and at the edges, and moved, duplicated and deleted from a handle at the top of each column, or moved with Alt+Shift+← and →. Deleting a column shows an Undo notification, and every change is announced to screen readers. @Humanaice 
- Grid columns can be reordered by dragging the grip in their handle, within their grid. Only columns are draggable: other blocks still move by cut and paste. Editors that already have `DndKit` keep their own drag handles. @Humanaice 
- In a host's settings sidebar, blocks of an accordion panel without settings of their own, such as text, show their place in the accordion and Move up, Move down and Delete. `InnerBlockSettingsActions` renders these actions below the settings of other blocks. An empty text block in a panel reads "Type text, or / for other blocks", and Expand all and Collapse all are announced to screen readers. @Humanaice 
- In an accordion, Esc selects the level above, one at a time: a block of a panel, its panel, the accordion, then the page, where the settings say how to choose a level. The breadcrumbs start at the page too. A click on the accordion's frame selects it, and deleting a panel selects its accordion. A block of a panel selected with Esc is deleted with Delete or Backspace, with an Undo notification, and Esc from the text of a block no longer selects the whole accordion. @Humanaice 
- Leave out the alignment of a teaser inside a grid, with a note: there it always shows its image above its text, like in Volto. A Plone block can declare its own `styleDefinitions` in its block config, which win over the registry's `styleFieldDefinition` of the same name. @sneridagh 
- Native Plate blocks can have style fields: fields marked `styleField: true` in the `schema` plugin option become CSS custom properties and `data-style-*` attributes, as for Plone blocks, at any depth. A block can bring its own definitions in the `styleDefinitions` option, and the registry's definitions are the fallback. The style field resolver now gets the data of the container a block is in. @Humanaice 
- Plate blocks can hold other blocks by declaring a `container` in their plugin options: the blocks it allows, whether it can be nested, what happens to it where it is not allowed, and schema enhancers for the blocks inside it. `getBlockConfig(editor, type, { at })` resolves the config of a Plone block with those overrides, and the slash menu only offers the blocks the container holds. The accordion uses it. @Humanaice 
- Tab from an accordion's last control goes on to its settings in the host's sidebar, and from the last of them to the text after the accordion; without a sidebar, it goes straight to that text. Shift+Tab from the accordion's first control goes to the text before it. @Humanaice 
- The accordion's controls to add content are quieter: panels are added at the end, the "Add a block" control at the end of a panel is faint while the pointer is over the panel and fully shown while the panel holds the selection, insert points between blocks stay faint until pressed, and the add controls open the slash menu without typing "/". @Humanaice 
- The blocks of an accordion panel have insert points between them and an "Add a block" control at the end of the panel. They have no toolbar of their own: Alt+Shift+↑ and ↓ move the block that holds the caret. Inside a panel, the slash menu only offers the blocks a panel can hold, and notes that accordions can't be nested. @Humanaice 

### Bugfix

- A Plone block inside a container, such as an accordion or a grid, only renders the style fields its container offers: a teaser's own background no longer paints over the container's block theme. The stored value is kept, and applies again when the block moves out. @Humanaice 
- Blocks inside a container, such as an accordion panel, no longer offer a block width in the toolbar, since the container sets their width. @Humanaice 
- Enter and the arrow keys on a Plone block nested in a container, such as an accordion panel, now act on that block instead of the top-level block that contains it. @Humanaice 
- Fixed an image uploaded or picked in a grid column, or in any block that moved since it was last drawn, that did not replace the placeholder: a Plone block now saves its data where it is when it saves, not where it was when it last rendered. @sneridagh 
- Fixed the "Untitled panel" placeholder showing over a panel's title after the panel before it was deleted. @Humanaice 
- Fixed the accordion's published view: panels fill the accordion even where the block container aligns its children to the start, and panel titles are bold whatever the theme's heading styles. The new `--block-accordion-title-weight` token sets their weight. @Humanaice 
- Fixed the icons of Plone blocks in the slash menu: it renders `React.memo` and `React.forwardRef` icon components and the SVG objects of Volto block configs, and only falls back to a square when a block has no usable icon. @sneridagh 

### Internal

- Added visual regression tests for the accordion in the editor: the selected accordion and its settings in the sidebar. @Humanaice 
- Added visual regression tests for the grid block in the editor and the published view. @Humanaice 

## 1.0.0-alpha.34 (2026-12-04)

### Feature

- Added `migrateVoltoCodeBlock` to `@plone/plate/migrations`, which converts a `codeBlock` block of the Volto add-on `@plonegovbr/volto-code-block` to a Plate code block. @sneridagh 
- Added the `belowTitle` slot to the title of the Plate renderer, and a `renderSlot` prop to `PlateRenderer` that renders it. @sneridagh 
- Columns now provide their share of the content width to the blocks inside them through `ColumnWidthContext`, so their images load a fitting scale. @sneridagh 

### Bugfix

- Migrated Volto inline code (`type: "code"`) to text with the Plate `code` mark with the new `migrateLegacyCodeInValue`, also part of `normalizeLegacyValue`, so inline code no longer breaks onto its own line. @sneridagh 
- The legacy bold, italic and strikethrough migrations now also convert the Volto elements `b`, `i` and `s`, which rendered as untyped blocks before. @sneridagh 

## 1.0.0-alpha.33 (2026-12-03)

### Bugfix

- Declare the dependencies on the other `@plone/*` packages as caret ranges (`workspace:^`), not exact versions: a project that installs a newer release of one of them no longer gets two copies of it, such as two configuration registries of `@plone/registry`. @sneridagh 

## 1.0.0-alpha.32 (2026-12-03)

### Breaking

- The blocks no longer set outer margins or padding; `@plone/layout` spaces them. An app that loads `@plone/plate`'s `content.css` without `@plone/layout`, such as Volto with volto-plate, must space the blocks and set their width in its own theme. The room around headings and the title is set with `--block-title-spacing-after` and `--block-h1-spacing-before` to `--block-h6-spacing-before`. Renamed `--code-token-*` to `--block-code-token-*` and the inline `--cellBackground` to `--block-table-cell-background`. The table of contents' highlight and empty message use theme tokens instead of palette colors. @danalvrz 

### Feature

- The shadcn overlays (popover, dialog, alert dialog, dropdown and context menus, tooltip) render into the container that react-aria's portal provider names, when the host sets one, such as the Aurora Public UI's theme scope, so they take the theme's values. Without a provider they render into `document.body`, as before. @Humanaice 
- The style fields mark a block with `data-surface="block"` when its block theme sets both `--theme-color` and `--theme-foreground-color`, so Aurora paints the block with its theme. They set every optional block theme property that the theme leaves out to `initial`, so a nested block theme doesn't inherit the outer theme's, and warn in the console when a value points at a token that follows the theme on the block (`--background`, `--foreground`, `--card`, `--border`, `--muted`…), a cycle. `BlockInnerContainer` passes other attributes to its element. @deodorhunter 

### Internal

- Add an acceptance test that the shadcn components follow each of Agave's skins, with the problems that wait for a decision marked as expected failures. @Humanaice 
- Fix `components.json`, so the shadcn CLI runs in the package again: it points at `@plone/theming/styles/tailwind.css` and uses the CLI 4 registry format. @Humanaice 

## 1.0.0-alpha.31 (2026-12-01)

### Internal

- Fixed the Storybook: it generates the size classes of the icons again. @sneridagh 

## 1.0.0-alpha.30 (2026-12-01)

### Internal

- Removed `../icons/src/svg.d.ts` from the TypeScript configuration: the `*.svg?react` declaration comes from `@plone/types`. @sneridagh 
- Removed the stale `@plone/aurora/*` path to the app from the TypeScript configuration. @sneridagh 

## 1.0.0-alpha.29 (2026-11-22)

### Internal

- Updated an acceptance test for the editor's Content tab, which is now Metadata. @sneridagh 

## 1.0.0-alpha.28 (2026-11-21)

### Internal

- Documented in `AGENTS.md` that the package also runs in Volto, and how to keep it working there. @sneridagh 

## 1.0.0-alpha.27 (2026-11-18)

### Feature

- Added the `MAIN_REGION` and `PLATE_TYPE` constants and deprecated `SOMERSAULT_KEY`. The document format docs now describe the `main` region. @sneridagh [#379](https://github.com/plone/aurora/issues/379)
- Added the `document_model` frontmatter to the docs of the Plate elements, and made the docs of the page document the docs of the `plone.plate` document model. @sneridagh 

## 1.0.0-alpha.26 (2026-10-29)

### Feature

- Added `config/plate-editor` and `config/plate-renderer` add-on modules, which add Plate plugins, slash menu items and floating toolbar buttons to the page editor and renderer without shadowing the presets. @sneridagh 
- Added the docs of the page document format and of its native elements, such as paragraphs, headings, tables and callouts, for the `@blocks-schema` endpoint. @sneridagh 
- The link nodes render the `Link` component from the component registry with `config.getComponent`, so add-ons can override it. `@plone/components` is no longer a peer or dev dependency. @pnicolli 

### Bugfix

- Fixed the default block width not being stored for every top-level block, so a saved page loads unchanged and version diffs no longer show width changes nobody made. @sneridagh 

### Internal

- Removed the test, spec, and story `exclude` entries from `tsconfig.json` that never matched any file, documenting that `check:ts` type-checks them. @sneridagh 
- The metadata title binding reads and writes the title through the form it is rendered in (`useOptionalFormContext`), instead of the `formAtom` registry utility. @sneridagh 

## 1.0.0-alpha.25 (2026-10-06)

### Breaking

- Removed the Plate media nodes (video, audio, file, media embed, upload placeholder and caption) from Aurora's block editor and renderer kits; Aurora uses Plone blocks for media instead. The stock `full` preset keeps them. @sneridagh 
- Removed the `variant` prop of `EditorView` and `PlateRenderer`. `EditorView` no longer applies the editor's `editorVariants` classes: the rendered content's root is styled by `styles/content.css`. @sneridagh 

### Feature

- Added the `block-p__list` and `block-p__item` classes to list markup, and the `data-list-style-type` attribute to list blocks, as part of the block content classname contract. @sneridagh [#200](https://github.com/plone/aurora/issues/200)
- Moved the code block styles from Tailwind utilities to `styles/content.css`, so themes can override them in both the Public UI and the editor. The code block has the `block-code_block__frame` and `block-code_block__pre` parts, and its syntax colors are `--code-token-*` custom properties. @sneridagh 
- Moved the list styles from Tailwind utilities to `styles/content.css`, so themes can override them in both the Public UI and the editor. Checked to-do items have a `data-checked` attribute, and the read-only checkbox of the rendered content the `block-p__checkbox` and `block-p__checkmark` parts. @sneridagh 
- Moved the styles of inline code, keyboard input, highlight, links and mentions from Tailwind utilities to `styles/content.css`, so themes can override them in both the Public UI and the editor. Mentions expose their bold, italic and underline marks as `data-bold`, `data-italic` and `data-underline`. Comments and suggestions now render as plain text in the public view. @sneridagh 
- Moved the styles of the callout, toggle, columns and table of contents, and of the rendered content root, from Tailwind utilities to `styles/content.css`, so themes can override them in both the Public UI and the editor. The rendered content no longer has any Tailwind classes. The new parts are `block-callout__body`, `__icon` and `__content`, `block-toggle__icon`, `block-column_group__row` and `__column`, `block-column__content`, and `block-toc__item`, `__empty` and `__highlight`. Table of contents entries have their heading level in `data-depth`. @sneridagh 
- Moved the styles of the paragraph, title, heading, blockquote and separator blocks from Tailwind utilities to `styles/content.css`, so themes can override them in both the Public UI and the editor. The separator gets the `block-hr__spacer` and `block-hr__line` parts, and the public title the `slate-title` class. @sneridagh 
- Moved the table styles from Tailwind utilities to `styles/content.css`, so themes can override them in both the Public UI and the editor. The table has the `block-table__scroll`, `block-table__wrapper`, `block-table__table` and `block-table__cell-content` parts, and cells mark their bordered sides with `data-border-*` attributes. @sneridagh 

### Internal

- Added an acceptance test that checks the public block content only uses contract classnames, with a list of pending Tailwind classes that may only shrink, and Stylelint rules for `styles/content.css`. @sneridagh [#200](https://github.com/plone/aurora/issues/200)
- Moved the `.block-inner-container` styles to `styles/content.css`, shared by the Public UI and the CMSUI. The selection outline of a floated image block is now dropped by the block adapter. @sneridagh 
- `BlockInnerContainer` merges its classes with `clsx` instead of the Tailwind-aware `cn`, since block content no longer uses Tailwind utilities. @sneridagh 

## 1.0.0-alpha.24 (2026-10-06)

### Internal

- Removed the unused `@plone/quanta` peer and dev dependency. @sneridagh 

## 1.0.0-alpha.23 (2026-10-06)

### Bugfix

- Fixed the caret jumping to the start of the title after inserting a Plone block (e.g. an image, teaser or listing) from the slash menu: the block's lazy Edit component now suspends inside its own boundary, so the block element is in the DOM when the editor is refocused, and only the block's own UI is non-editable, so the browser can place the caret on it. @sneridagh 

## 1.0.0-alpha.22 (2026-10-03)

### Internal

- Moved the `settle` visual test helper to the shared Playwright tooling. @sneridagh [#199](https://github.com/plone/aurora/issues/199)
- Added Playwright visual regression tests for native blocks and editor overlays. @sneridagh 
- Import icons from `@plone/icons`. Import Quanta components from `@plone/quanta`. @pnicolli 
- Removed the unused native Plate image (`img`) node, its components and toolbar entries; Aurora uses the Plone image block instead. @sneridagh 
- The `release` scripts now take the GitHub token from `gh auth token` when `GITHUB_TOKEN` is not set, and run `towncrier` with `uvx` instead of `pipx`. @sneridagh 

## 1.0.0-alpha.21 (2026-10-01)

### Breaking

- Replaced `SlashMenuContext.translate` with `t`, following the i18next `t(key, { defaultValue, ...values })` signature, removed `getIntl`, and removed the unused `SplitHotkeyPlugin`, `split-utils` and the `blocksApi` prop of `PlateEditor`. @sneridagh 

### Feature

- Added an `I18nPlugin` and `t` / `language` props to `PlateEditor`, following react-i18next, so hosts inject their own i18n machinery, and translated the slash menu labels. Plate code reads them with the `useTranslation()` hook or `getTranslation(editor)`. The `intl` prop is deprecated. @sneridagh 

## 1.0.0-alpha.20 (2026-09-30)

### Feature

- Added Cut, Copy and Paste to the block context menu, and reordered its actions. @sneridagh 

## 1.0.0-alpha.19 (2026-09-30)

### Bugfix

- Fixed dragging a Plone block (e.g. an image) in the editor deleting it instead of moving it: the void block element now renders its children, so Slate can resolve the spacer text when it copies the block into the drag data. @sneridagh 
- Fixed pasted or dropped images vanishing from the editor after the upload: in the `somersault-editor` preset, pasting or dropping image files now uploads them and inserts Plone image blocks, instead of image nodes that no editor kit renders. @sneridagh 

## 1.0.0-alpha.18 (2026-09-29)

### Feature

- Added Heading 5 and Heading 6 to the slash menu, the "Turn into" toolbar menu and the block context menu. @sneridagh 
- Added a `# ` markdown shortcut that restores the title block when the page has none, like the "Title" slash menu item. With a title block present, `# ` is left as typed. @sneridagh 

### Bugfix

- Removed Heading 1 from the block context menu's "Turn into" submenu and from the insert toolbar menu, since H1 is reserved for the title and the editor has no H1 plugin. @sneridagh 

## 1.0.0-alpha.17 (2026-09-29)

### Breaking

- Upgraded Plate.js packages to 52.x. Static rendering helpers are now imported from `platejs/static`, and the unused `@ai-sdk/google` and `@ai-sdk/openai` dependencies were removed. @sneridagh 
- Upgraded Plate.js packages to 53.x and the AI SDK to v7. Blockquotes are now stored as containers of blocks, markdown shortcuts are configured as `inputRules` on each feature kit, and `@platejs/autoformat` was removed. The `//` to `÷` substitution was dropped, since it broke typing URLs. @sneridagh 

### Feature

- Added `migrateLegacyBlockquotesInValue` to convert legacy flat blockquotes into blockquote containers, also applied by `normalizeLegacyValue`. @sneridagh 
- Removed the AI entry points (slash menu action, block context menu item and floating toolbar button) from the editor when the AI chat plugin is not part of the preset, as in Aurora's presets. @sneridagh 

### Bugfix

- Added accessible names to icon-only editor controls: toolbar buttons now expose their tooltip as label, list and block width split buttons, the toggle button (with `aria-expanded`) and the code block language picker are labelled. @sneridagh 
- Fixed code blocks shrinking to fit their content in the public view, instead of spanning their default block width. @sneridagh 
- Fixed nested blocks, like paragraphs in a blockquote, table cell or column, getting their own block width instead of filling their container. The editor now also normalizes the loaded value, which restores the trailing paragraph after the title. @sneridagh 

### Internal

- Added acceptance tests for the native blocks of Aurora's presets (slash menu, floating toolbar, block context menu, block interactions and Word, HTML and markdown paste), with programmatic test page fixtures. @sneridagh 

## 1.0.0-alpha.16 (2026-09-21)

### Bugfix

- Fixed React "unrecognized prop" warning by emitting style field data attributes in kebab-case (e.g. `data-style-block-width`). @sneridagh 

### Internal

- Replaced remaining `Seven` references with `Plone Aurora` in code comments. @sneridagh 
- Upgraded `html2canvas-pro` to `2.x`, as the deprecated `1.5.x` series is no longer maintained. @sneridagh 

## 1.0.0-alpha.15 (2026-09-11)

### Bugfix

- Add `.npmignore` so the `lib/` directory (with the shadcn `cn` helper in `lib/utils.ts`) is included in the published package. Previously pnpm fell back to the monorepo-root `.gitignore` (which ignores `/lib/`) and silently dropped it, breaking all consumers with "Can't resolve '../../lib/utils'". 

## 1.0.0-alpha.14 (2026-09-05)

### Internal

- Added `vite.extend.js` and a dependency audit path to pre-bundle Plate runtime dependencies, reducing dev server startup reloads. @arybakov05 
- Move legacy Slate → Plate normalization out of always-on runtime `normalizeNode` plugins and into a single `insertFragment` paste boundary (`LegacyPastePlugin`). The server now hands over already-migrated data, so the runtime legacy mark/list/link plugins were removed from the editor and renderer kits; pasting a legacy volto-slate fragment is still normalized. @sneridagh 
- Reformatted editor source for compatibility with Prettier 3.8. @sneridagh 

## 1.0.0-alpha.13 (2026-07-24)

### Bugfix

- Added passing the `className` from parent in renderer and editor components. @sneridagh 

## 1.0.0-alpha.12 (2026-07-21)

### Feature

- Added possibility to extend the comments engine with `commentsPlugins`. @sneridagh [#154](https://github.com/plone/volto/issues/154)

## 1.0.0-alpha.11 (2026-07-17)

### Feature

- Restyle the discussion and suggestion popovers, add inline Resolve/Reply actions, and support rendering comment and suggestion popovers in read-only mode with the correct suggestion colours and clicked-mark targeting. @sneridagh [#150](https://github.com/plone/volto/issues/150)

## 1.0.0-alpha.10 (2026-07-06)

### Internal

- Fixed dependencies for `@plone/plate` given the fact that we want it to work in Volto environments too. @sneridagh [#149](https://github.com/plone/volto/issues/149)

## 1.0.0-alpha.9 (2026-07-02)

### Breaking

- Renamed adapted registry-backed block nodes from `unknown` to `ploneBlock`, added the `BlockAnatomyPlugin` class contract, and made `blockWidth` a baseline `ploneBlock` style field. @sneridagh 

### Feature

- Integrate links with ObjectBrowser. @sneridagh [#8246](https://github.com/plone/volto/issues/8246)
- Added `data-style-*` attributes for resolved style field values in the Somersault-based editor element props. @sneridagh 

### Bugfix

- Remove the native Plate Image block from the slash command "Text blocks" group in favor of the custom Image block available in the "Blocks" group. @iFlameing 
- fix 'Maximum update depth exceeded' errors on @@edit. @frapell 

### Internal

- Unify Makefile files across the packages. @ionlizarazu 
- Update to storybook 10. @sneridagh 
- Updated Plate TypeScript configuration to resolve Aurora app modules through `@plone/aurora`. @sneridagh 

## 1.0.0-alpha.8 (2026-05-13)

### Feature

- Added first-class generic style field support while preserving `blockWidth` fallback for Plone blocks and explicit width handling for Plate-native blocks. @sneridagh 

## 1.0.0-alpha.7 (2026-05-08)

### Bugfix

- Fixed the floating toolbar width handler button, if there's only a single option, do not show. @sneridagh 

## 1.0.0-alpha.6 (2026-05-08)

### Feature

- Added a generic schema-driven style fields plugin for Plate and migrated `blockWidth` to use the shared style field runtime. @sneridagh 

## 1.0.0-alpha.5 (2026-05-07)

### Bugfix

- Prevent `input.css` import directly from the repo, since it's plain wrong. @sneridagh 

## 1.0.0-alpha.4 (2026-05-07)

### Feature

- Added shared Plate context state for comments and suggestion editing, including inline suggestion tracking and toolbar-driven suggestion mode for the new collaborative editor flow. @sneridagh 

### Bugfix

- Kept fast add-view title typing synchronized in the title block and aligned the empty title placeholder with the constrained title container. 

### Internal

- Added AGENTS.md file. @pnicolli 
- Aligned Plate's editor typings and debounce dependency setup with the monorepo-wide typecheck cleanup. 
- Switched Plate's local `@testing-library/jest-dom` dev dependency to the shared catalog entry during the monorepo dependency cleanup. 

## 1.0.0-alpha.3 (2026-04-16)

### Breaking

- Remove output.css from @plone/plate and generation command. @sneridagh
  Remove Plate image plugin. @sneridagh [#8015](https://github.com/plone/volto/issues/8015)
- Refactored and re-thinked blockWidth feature. @sneridagh [#8053](https://github.com/plone/volto/issues/8053)
- Refactored and re-thinked slash menu plugin extensibility story. @sneridagh [#8054](https://github.com/plone/volto/issues/8054)
- Removed the h1 plugin from the general BasicBlocksKit configuration. @sneridagh [#8056](https://github.com/plone/volto/issues/8056)

### Feature

- Added detection of title block in Plate's table of contents plugin. @arybakov05
  Scroll to headings and highlight them after clicking a Plate table of contents entry in the static view. @arybakov05 [#6722](https://github.com/plone/volto/issues/6722)
- Somersault editor support. @sneridagh [#7921](https://github.com/plone/volto/issues/7921)
- Refactored runtime migrations to match the somersault editor, reorganize server config files. Fixed tests. @sneridagh [#8021](https://github.com/plone/volto/issues/8021)
- Add an always shown placeholder for the title if empty. @sneridagh [#8057](https://github.com/plone/volto/issues/8057)
- Added runtime migration for default blockWidths. @sneridagh [#8071](https://github.com/plone/volto/issues/8071)
- Improve implementation of the block widths, not normalizing on render every time in the block-width plugin, but tapping on block creation. @sneridagh [#8099](https://github.com/plone/volto/issues/8099)
- Fixed discussion kit render placement aboveNodes->belowNodes. @sneridagh [#8101](https://github.com/plone/volto/issues/8101)
- Fixed linting. @sneridagh [#8106](https://github.com/plone/volto/issues/8106)
- Added remaining block inner containers. @sneridagh 

### Bugfix

- Fixed block inner container CSS for seven styling. @sneridagh [#8076](https://github.com/plone/volto/issues/8076)
- Fixed SOMERSAULT_KEY constant, it is centralized now. @sneridagh [#8078](https://github.com/plone/volto/issues/8078)

### Internal

- Removed `react-player` from Plate's editable video node to drop the `dash.js` build dependency and its noisy build warning output. @sneridagh 
- Updated packages configuration for vite 8. @pnicolli 

## 1.0.0-alpha.2 (2026-02-03)

### Breaking

- Removed Cypress support.
  Added Playwright support. Move all existing Cypress tests to Playwright. @sneridagh [#7827](https://github.com/plone/volto/issues/7827)

## 1.0.0-alpha.1 (2025-12-23)

### Feature

- Upgrade to last version.
  New LegacyLinkPlugin that supports the legacy link data structure used in slate block
  Pluggable config system (initial, temptative one)
  Rendering using PlateStatic means, so it uses Plate internals (which are pluggable)
  Drop all things old slate
  More "ordered" files layout
  Reusable PlateEditor and PlateView from the outside, so you can taylor your own editor and renderer (eg. outside text block use case.) @sneridagh [#7393](https://github.com/plone/volto/issues/7393)
- Added ESlint Tailwind plugin for prettifying and wrapping up the classNames in components.
  Amended components classNames by applying the plugin. @sneridagh [#7434](https://github.com/plone/volto/issues/7434)
- On the fly legacy slate to plate converters. @sneridagh [#7650](https://github.com/plone/volto/issues/7650)
- Split editor from Plate feature. @sneridagh [#7653](https://github.com/plone/volto/issues/7653)
- Rename plugin to CypressPlugin. Removed support for using registry based `useBlocksAPI`, using the embedded editor instead. Removed dependency on `@platejs/playwright`. Added Cypress Plate helpers and documentation. @sneridagh [#7668](https://github.com/plone/volto/issues/7668)

### Bugfix

- Cleaned up translations. @pnicolli [#7410](https://github.com/plone/volto/issues/7410)
- Missing `React` imports from last ESlint cleanup. @sneridagh [#7458](https://github.com/plone/volto/issues/7458)

### Internal

- Fixed unused vars linting rule. Fixed all code that violated this rule. @sneridagh [#7395](https://github.com/plone/volto/issues/7395)
- Linting for remaining TW classNames under callees due to missconfiguration. @sneridagh [#7467](https://github.com/plone/volto/issues/7467)
- Removed for now the DnD plugin. @sneridagh 
- Support for volto-plate and React 18 fixes. @sneridagh 

### Documentation

- Added documentation on the legacy slate on the fly converters. @sneridagh [#7650](https://github.com/plone/volto/issues/7650)

## 1.0.0-alpha.0 (2025-09-29)

### Feature

- Initial work on the package. Initial implementation of the Plate integration. @sneridagh [#7346](https://github.com/plone/volto/issues/7346)

### Internal

- Add `@testing-library/react` to the catalog. @sneridagh [#7372](https://github.com/plone/volto/issues/7372)

## 1.0.0 (unreleased)
