---
myst:
  html_meta:
    "description": "Create a container block for the Plate editor from an add-on, a block that holds other blocks"
    "property=og:description": "Create a container block for the Plate editor from an add-on, a block that holds other blocks"
    "property=og:title": "Create a container block"
    "keywords": "Plone Aurora, Plate, container, blocks, inner blocks, add-on, slash menu, settings"
---

# Create a container block

This guide shows how an add-on creates a container block, a block that holds other blocks, with the container model of `@plone/plate`.
As an example, it creates a callout: a highlighted box that holds text, headings, lists, and images.

Read {doc}`/conceptual-guides/block-containers` first for the model, and {doc}`add-plate-plugins` for how an add-on adds plugins to the editor and the renderer.

## Plan the structure

The callout has two elements:

`callout`
:   The container element, with an `id` and a `highlighted` setting.

`callout_body`
:   The blocks parent: its children are the inner blocks.

```json
{
  "type": "callout",
  "id": "a1b2c3",
  "highlighted": true,
  "children": [
    {
      "type": "callout_body",
      "children": [
        { "type": "p", "children": [{ "text": "Opening hours change in August." }] }
      ]
    }
  ]
}
```

The blocks parent must be an element below the container element.
That's why the callout has a body, even though it has nothing else inside.

## Declare the container

The shared part of the callout goes in a module that both the editor and the renderer import.
Start with its types and the container spec.

```ts
// my-addon/callout/container.ts
import { nanoid, type TElement } from 'platejs';
import {
  createEmptyParagraph,
  withoutFields,
  type BlockContainerSpec,
} from '@plone/plate/components/editor/plugins/containers';

export const CALLOUT_KEY = 'callout';
export const CALLOUT_BODY_KEY = 'callout_body';

export const createCallout = (): TElement => ({
  type: CALLOUT_KEY,
  id: nanoid(),
  children: [{ type: CALLOUT_BODY_KEY, children: [createEmptyParagraph()] }],
});

export const calloutContainer: BlockContainerSpec = {
  type: CALLOUT_KEY,
  blocksParent: CALLOUT_BODY_KEY,
  allowedBlocks: ['p', 'h2', 'h3', 'ul', 'ol', 'image', CALLOUT_KEY],
  // A callout that ends up in another callout moves after it.
  whenDisallowed: 'move-after',
  blocksConfig: {
    image: {
      schemaEnhancer: (schema, { t }) =>
        withoutFields(
          schema,
          ['align', 'size'],
          t('my-addon.callout.imageNote', {
            defaultValue: 'Inside a callout, images use its full width.',
          }),
        ),
    },
  },
  label: (t) => t('my-addon.callout.label', { defaultValue: 'Callout' }),
  nestingNote: (t) =>
    t('my-addon.callout.noNesting', {
      defaultValue: "Callouts can't be placed inside a callout.",
    }),
};
```

`allowedBlocks` lists `callout` on purpose.
The callout isn't `nestable`, so it's never offered inside itself, but a paste can still bring one there, and `whenDisallowed` then decides what happens to it.
See {doc}`/conceptual-guides/block-containers` for every field.

## Keep the structure valid

Plate.js normalizes the document after every change, and on load.
The callout's plugin keeps its own structure valid, and leaves the inner blocks to `normalizeInnerBlocks()`.

```ts
// my-addon/callout/normalize.ts
import { ElementApi, nanoid, type Path, type SlateEditor, type TElement } from 'platejs';
import { normalizeInnerBlocks } from '@plone/plate/components/editor/plugins/containers';

import { CALLOUT_BODY_KEY, CALLOUT_KEY } from './container';

/** Returns `true` when it changed the editor: the node is normalized again. */
export const normalizeCalloutNode = (
  editor: SlateEditor,
  node: TElement,
  path: Path,
): boolean => {
  if (node.type === CALLOUT_KEY) {
    if (typeof node.id !== 'string' || !node.id) {
      editor.tf.setNodes({ id: nanoid() }, { at: path });
      return true;
    }
    const [first] = node.children;
    const hasBody =
      node.children.length === 1 &&
      ElementApi.isElement(first) &&
      first.type === CALLOUT_BODY_KEY;
    if (!hasBody) {
      // Everything inside the callout goes into one body.
      editor.tf.wrapNodes(
        { type: CALLOUT_BODY_KEY, children: [] },
        { at: path, children: true },
      );
      return true;
    }
    return false;
  }

  if (node.type === CALLOUT_BODY_KEY) {
    const parent = editor.api.parent(path);
    if (!parent || parent[0].type !== CALLOUT_KEY) {
      // A body outside a callout leaves its blocks in place.
      editor.tf.unwrapNodes({ at: path });
      return true;
    }
    // An empty body gets a paragraph, and blocks it can't hold are changed
    // or moved after the callout.
    return normalizeInnerBlocks(editor, node, path);
  }

  return false;
};
```

Change one thing per call, and return `true` after it: Plate.js normalizes the node again, with fresh paths.

## Create the plugins

The base plugins have no React components, so the renderer can use them too.
The callout's plugin declares the container in its `container` option and its selection level in its `settings` option, runs the normalization, and leaves the callout out of copied fragments.

```ts
// my-addon/callout/plugins.ts
import { createSlatePlugin, ElementApi } from 'platejs';
import { withInnerBlocksFragment } from '@plone/plate/components/editor/plugins/containers';
import type { NodeSettingsDeclaration } from '@plone/plate/components/editor/plugins/block-settings';

import { CALLOUT_BODY_KEY, CALLOUT_KEY, calloutContainer } from './container';
import { normalizeCalloutNode } from './normalize';

export const calloutSettings: NodeSettingsDeclaration = {
  label: (t) => t('my-addon.callout.label', { defaultValue: 'Callout' }),
};

export const BaseCalloutPlugin = createSlatePlugin({
  key: CALLOUT_KEY,
  node: { isElement: true, isContainer: true },
  options: { container: calloutContainer, settings: calloutSettings },
})
  .overrideEditor(({ editor, tf: { normalizeNode } }) => ({
    transforms: {
      normalizeNode(entry, options) {
        const [node, path] = entry;
        if (ElementApi.isElement(node) && normalizeCalloutNode(editor, node, path)) {
          return;
        }
        return normalizeNode(entry, options);
      },
    },
  }))
  // Copying a block of a callout copies the block, not the callout.
  .overrideEditor(withInnerBlocksFragment);

export const BaseCalloutBodyPlugin = createSlatePlugin({
  key: CALLOUT_BODY_KEY,
  node: { isElement: true, isContainer: true },
});
```

## Add it to the editor

The editor needs components for both elements, the settings form, the slash menu item, and `BlockSettingsKit`, which renders the settings of selection levels.

### Components

The callout renders its body as its children.
A button opens its settings, in the host's sidebar, or in a popover in an editor without one.

```tsx
// my-addon/callout/callout-node.tsx
import { PlateElement, type PlateElementProps } from 'platejs/react';
import { SlidersHorizontalIcon } from 'lucide-react';
import { BlockSettingsTrigger } from '@plone/plate/components/ui/block-settings';
import { useTranslation } from '@plone/plate/components/editor/plugins/i18n';

export function CalloutElement(props: PlateElementProps) {
  const { t } = useTranslation();
  const { element } = props;
  return (
    <PlateElement
      {...props}
      className="block-callout"
      attributes={{
        ...props.attributes,
        'data-highlighted': element.highlighted ? 'true' : 'false',
      }}
    >
      <div contentEditable={false} className="block-callout__actions">
        <BlockSettingsTrigger
          target={{ type: 'callout', id: String(element.id) }}
          label={t('my-addon.callout.settings', { defaultValue: 'Callout settings' })}
        >
          <SlidersHorizontalIcon aria-hidden="true" />
        </BlockSettingsTrigger>
      </div>
      {props.children}
    </PlateElement>
  );
}

export function CalloutBodyElement(props: PlateElementProps) {
  return <PlateElement {...props} className="block-callout__body" />;
}
```

Controls on the canvas, such as the settings button, need `contentEditable={false}`, so the caret doesn't go into them.

### Settings form

A level's `component` gets the node and its path.
Build it with Quanta, so it looks like the host's other settings.

```tsx
// my-addon/callout/callout-settings.tsx
import { Switch } from '@plone/quanta';
import { useEditorRef } from 'platejs/react';
import type { NodeSettingsProps } from '@plone/plate/components/editor/plugins/block-settings';
import { useTranslation } from '@plone/plate/components/editor/plugins/i18n';

export function CalloutSettingsForm({ node, path }: NodeSettingsProps) {
  const editor = useEditorRef();
  const { t } = useTranslation();
  return (
    <Switch
      isSelected={node.highlighted === true}
      onChange={(highlighted) => editor.tf.setNodes({ highlighted }, { at: path })}
    >
      {t('my-addon.callout.highlighted', { defaultValue: 'Highlighted' })}
    </Switch>
  );
}
```

### The editor extension

Turn the base plugins into editor plugins with their components, and add the slash menu item.

```tsx
// my-addon/config/plate-editor.tsx
import { PathApi } from 'platejs';
import { toPlatePlugin, type PlateEditor } from 'platejs/react';
import { MessageSquareWarningIcon } from 'lucide-react';
import type { PlateEditorExtension } from '@plone/plate/extensions';
import { BlockSettingsKit } from '@plone/plate/components/editor/plugins/block-settings/block-settings-kit';

import { createCallout } from '../callout/container';
import { CalloutBodyElement, CalloutElement } from '../callout/callout-node';
import { CalloutSettingsForm } from '../callout/callout-settings';
import { BaseCalloutBodyPlugin, BaseCalloutPlugin, calloutSettings } from '../callout/plugins';

const CalloutPlugin = toPlatePlugin(BaseCalloutPlugin);
const CalloutBodyPlugin = toPlatePlugin(BaseCalloutBodyPlugin);

/** Inserts a callout after the current block, with the caret inside it. */
const insertCallout = (editor: PlateEditor) => {
  const block = editor.api.block();
  if (!block) return;
  let at = PathApi.next(block[1]);
  editor.tf.insertNodes(createCallout(), { at });
  // The empty line where "/" was typed goes away.
  if (editor.api.isEmpty(block[0])) {
    editor.tf.removeNodes({ at: block[1] });
    at = block[1];
  }
  // The caret goes into the callout's first block.
  editor.tf.select(editor.api.start([...at, 0, 0])!);
};

const extension: PlateEditorExtension = {
  plugins: [
    ...BlockSettingsKit,
    CalloutPlugin.withComponent(CalloutElement).configure({
      options: {
        settings: { ...calloutSettings, component: CalloutSettingsForm },
      },
    }),
    CalloutBodyPlugin.withComponent(CalloutBodyElement),
  ],
  slashMenu: {
    extendGroups: (groups, editor, { t }) =>
      groups.map((group) =>
        group.group === 'Advanced blocks'
          ? {
              ...group,
              items: [
                ...group.items,
                {
                  icon: <MessageSquareWarningIcon />,
                  value: 'callout',
                  label: t?.('my-addon.callout.label', { defaultValue: 'Callout' }),
                  keywords: ['note', 'box', 'highlight'],
                  onSelect: (editor) => insertCallout(editor),
                },
              ],
            }
          : group,
      ),
  },
};

export default extension;
```

`BlockSettingsKit` is safe to add more than once: the accordion and the grid add it too, and the editor keeps one.

You don't filter the item by container yourself.
Inside a container, the slash menu leaves out the items whose `value` its blocks parent can't hold: the callout's item doesn't show inside a callout, nor inside a grid column unless the grid's `allowedBlocks` lists `callout`.

## Add it to the renderer

The published view uses the base plugins with static components.

```tsx
// my-addon/config/plate-renderer.tsx
import { SlateElement, type SlateElementProps } from 'platejs/static';
import type { PlateRendererExtension } from '@plone/plate/extensions';

import { BaseCalloutBodyPlugin, BaseCalloutPlugin } from '../callout/plugins';

function CalloutElementStatic(props: SlateElementProps) {
  return (
    <SlateElement
      {...props}
      className="block-callout"
      attributes={{
        ...props.attributes,
        'data-highlighted': props.element.highlighted ? 'true' : 'false',
      }}
    />
  );
}

function CalloutBodyElementStatic(props: SlateElementProps) {
  return <SlateElement {...props} className="block-callout__body" />;
}

const extension: PlateRendererExtension = {
  plugins: [
    BaseCalloutPlugin.withComponent(CalloutElementStatic),
    BaseCalloutBodyPlugin.withComponent(CalloutBodyElementStatic),
  ],
};

export default extension;
```

To let the blocks inside adapt to the callout, wrap the body's children in `BlockContainerProvider`, from `@plone/helpers`, with a `BlockContainerInfo`, in both components.
The grid does this for its columns (see {doc}`/conceptual-guides/block-containers`).

## Style it

Give the callout its styles with the classes and data attributes of its components, such as `.block-callout` and `[data-highlighted="true"]`, in the add-on's content styles.
Follow {doc}`style-blocks-in-a-theme`, so themes can change it with tokens.

## Test it

Unit tests can create an editor with the base plugins and check the rules, without a browser:

```ts
import { createPlateEditor } from 'platejs/react';
import { getBlockContainer } from '@plone/plate/components/editor/plugins/containers';

const editor = createPlateEditor({
  plugins: [BaseCalloutPlugin, BaseCalloutBodyPlugin],
  value: [{ type: 'callout', children: [{ type: 'p', children: [{ text: 'Hi' }] }] }],
});
editor.tf.normalize({ force: true });

// The paragraph moved into a new body, and the callout got an ID.
expect(editor.children[0].children[0].type).toBe('callout_body');
expect(getBlockContainer(editor, [0, 0, 0])?.spec.type).toBe('callout');
```

Check in the browser, too: insert a callout from the slash menu, check that {kbd}`/` inside it offers only its blocks, and paste a callout into it.
