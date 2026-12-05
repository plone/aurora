---
myst:
  html_meta:
    "description": "Replace the add, edit, or translate form of a content type in Plone Aurora"
    "property=og:description": "Replace the add, edit, or translate form of a content type in Plone Aurora"
    "property=og:title": "Replace the forms of a content type"
    "keywords": "Plone Aurora, CMSUI, AddForm, EditForm, TranslateForm, content type, add form, edit form, registerComponent"
---

# Replace the forms of a content type

This guide shows you how to give a content type its own add, edit, or translate form.

The `@@add`, `@@edit`, and `@@translate` routes of `@plone/cmsui` look up their form in the registry, per content type.
A content type with its own editing needs, such as a guided first step, can replace one of them and keep the routes.
The example in this guide adds a video from its address.

(replace-forms-how-the-routes-choose-a-form)=

## How the routes choose a form

Each route loads its data, and then renders the first of these:

1.  The component registered under the route's form name, with the content type as its dependency.
2.  The default form of `@plone/cmsui`.

| Route | Form name | Content type it looks up | Props |
|---|---|---|---|
| `@@add` | `AddForm` | the type of the new item | `AddFormProps` |
| `@@edit` | `EditForm` | the type of the edited item | `EditFormProps` |
| `@@translate` | `TranslateForm` | the type of the source item | `TranslateFormProps` |

A registered form receives the same props as the default form: the data of the route's loader.
It can render the default form with other props, render `ContentForm` itself, or render something else first.
The routes keep their loaders and actions.
The default forms save through the route's action.

You register each of the add, edit, and translate forms on its own.
A content type can replace only one of them.

(replace-forms-register-a-form)=

## Register a form

Register your component in your add-on's configuration with `config.registerComponent`.
Give it the form name, and the content type as its dependency.

```ts
import type { ConfigType } from '@plone/registry';
import EventEditForm from './components/EventEditForm';

export default function install(config: ConfigType) {
  config.registerComponent({
    name: 'EditForm',
    dependencies: ['Event'],
    component: EventEditForm,
  });

  return config;
}
```

`@plone/cmsui` declares the props of the three form names.
The type check rejects a component that doesn't take them.
Import the props types from the default forms:

```ts
import type { AddFormProps } from '@plone/cmsui/components/AddForm/AddForm';
import type { EditFormProps } from '@plone/cmsui/components/EditForm/EditForm';
import type { TranslateFormProps } from '@plone/cmsui/components/TranslateForm/TranslateForm';
```

(replace-forms-add-a-video-from-its-address)=

## Add a video from its address

This example replaces the add form of a `Video` content type.
The editor first sees a single field for the video's address, and a button.
The button asks the backend for the video's metadata.
When the metadata comes back, the default add form opens, with the fields already filled in.

The example assumes that your backend add-on provides a `@video-metadata` endpoint.
It takes a `POST` request with `{ "videoUrl": "<url>" }`, and returns the video's `title` and `description`.

(replace-forms-fetch-the-metadata-on-the-server)=

### Fetch the metadata on the server

Add a method for the endpoint to the Plone client, as {doc}`add-client-endpoints` describes.

```{code-block} ts
:caption: packages/\<add-on-name>/client/index.ts
import { apiRequest } from '@plone/client';
import type PloneClient from '@plone/client';
import type { RequestResponse } from '@plone/client';

export type VideoMetadata = {
  title: string;
  description: string;
};

export async function fetchVideoMetadata(
  this: PloneClient,
  { path, videoUrl }: { path: string; videoUrl: string },
): Promise<RequestResponse<VideoMetadata>> {
  const container = path === '/' ? '' : path;
  return apiRequest('post', `${container}/@video-metadata`, {
    config: this.config,
    data: { videoUrl },
  });
}

export const clientEndpoints = { fetchVideoMetadata };

declare module '@plone/client' {
  interface PloneClientExtensions {
    fetchVideoMetadata: typeof fetchVideoMetadata;
  }
}
```

The browser doesn't call the backend directly.
Add a resource route whose action calls the endpoint with the client of the request.
The client sends the editor's credentials to the backend.

```{code-block} ts
:caption: packages/\<add-on-name>/routes/videoMetadata.ts
import {
  data,
  type ActionFunctionArgs,
  type RouterContextProvider,
} from 'react-router';
import { ploneClientContext } from '@plone/react-router/context';

export async function action({
  params,
  request,
  context,
}: ActionFunctionArgs<RouterContextProvider>) {
  const { videoUrl } = (await request.json()) as { videoUrl: string };
  const cli = context.get(ploneClientContext);

  try {
    const { data: metadata } = await cli.fetchVideoMetadata({
      path: `/${params['*'] || ''}`,
      videoUrl,
    });
    return metadata;
  } catch {
    return data(
      { error: 'Could not fetch the metadata of this video.' },
      { status: 502 },
    );
  }
}
```

{doc}`routes` explains the conventions of resource routes.

(replace-forms-write-the-form)=

### Write the form

The form takes `AddFormProps`.
Until the metadata comes back, it renders the address field and the button.
Then it renders the default `AddForm`, with the metadata in `initialValues`.

```{code-block} tsx
:caption: packages/\<add-on-name>/components/VideoAddForm.tsx
import { useState } from 'react';
import { useFetcher } from 'react-router';
import { Button, TextField } from '@plone/quanta';
import AddForm, {
  type AddFormProps,
} from '@plone/cmsui/components/AddForm/AddForm';
import type { VideoMetadata } from '../client';

type MetadataResponse = VideoMetadata | { error: string };

export default function VideoAddForm(props: AddFormProps) {
  const [videoUrl, setVideoUrl] = useState('');
  const fetcher = useFetcher<MetadataResponse>();
  const result = fetcher.data;

  if (result && !('error' in result)) {
    return (
      <AddForm
        {...props}
        initialValues={{
          title: result.title,
          description: result.description,
          video_url: videoUrl,
        }}
      />
    );
  }

  return (
    <form
      className="mx-auto mt-24 flex max-w-2xl flex-col gap-4 p-4"
      onSubmit={(event) => {
        event.preventDefault();
        fetcher.submit(
          { videoUrl },
          {
            method: 'post',
            action: `/@video-metadata${props.path}`,
            encType: 'application/json',
          },
        );
      }}
    >
      <TextField
        label="Video address"
        placeholder="Paste the address of the video"
        type="url"
        value={videoUrl}
        onChange={setVideoUrl}
        isRequired
        isInvalid={Boolean(result && 'error' in result)}
        errorMessage={result && 'error' in result ? result.error : undefined}
      />
      <Button
        type="submit"
        variant="primary"
        isDisabled={!videoUrl || fetcher.state !== 'idle'}
      >
        Fetch the video's metadata
      </Button>
    </form>
  );
}
```

`initialValues` sets the fields that the new item starts with, by field name.
Its `title` also goes into the empty title node of the content type's initial blocks.
{doc}`set-initial-blocks` describes the initial blocks.

The default `AddForm` saves through the action of the `@@add` route, as it does without your form.
The new item gets the values that the editor saw and changed.

(replace-forms-register-the-form)=

### Register the form

Register the client endpoint, the resource route, and the form in your add-on's configuration.

```{code-block} ts
:caption: packages/\<add-on-name>/index.ts
import type { ConfigType } from '@plone/registry';
import { clientEndpoints } from './client';
import VideoAddForm from './components/VideoAddForm';

export default function install(config: ConfigType) {
  config.registerUtility({
    name: '<add-on-name>',
    type: 'clientEndpoints',
    method: () => clientEndpoints,
  });

  config.registerRoute({
    type: 'prefix',
    path: '@video-metadata',
    children: [
      {
        type: 'route',
        path: '*',
        file: '<add-on-name>/routes/videoMetadata.ts',
      },
    ],
  });

  config.registerComponent({
    name: 'AddForm',
    dependencies: ['Video'],
    component: VideoAddForm,
  });

  return config;
}
```

The `@@add` route of a `Video` now starts with the address field.
The add forms of the other content types don't change.

(replace-forms-props-of-the-forms)=

## Props of the forms

`AddFormProps`
:   `type`, the content type of the new item.
    `schema`, the schema of the content type.
    `path`, the container that receives the new item.
    `breadcrumbs`, the container's trail.
    `initialBlocks`, the initial blocks of the content type.
    `initialValues`, optional field values that the new item starts with.

`EditFormProps`
:   `content`, the edited item.
    `schema`, the schema of its content type.
    `initialBlocks`, the initial blocks of the content type, when the item has no document yet.

`TranslateFormProps`
:   `source`, the item to translate.
    `schema`, the schema of its content type.
    `initial`, the values that the translation starts with.
    `targetLanguage`, the language of the translation.
    `targetRoot`, the language root that receives the translation.
    `breadcrumbs`, the trail of the language root.

```{seealso}
{doc}`register-and-retrieve-components` describes the component registry and its dependencies.
```
