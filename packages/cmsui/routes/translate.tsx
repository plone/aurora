import {
  data,
  redirect,
  RouterContextProvider,
  useLoaderData,
  type ActionFunctionArgs,
  type LoaderFunctionArgs,
} from 'react-router';
import { flattenToAppURL } from '@plone/helpers';
import { requireAuthCookie } from '@plone/react-router';
import type { Content } from '@plone/types';
import {
  ploneClientContext,
  ploneContentContext,
} from '@plone/react-router/context';
import { PLATE_TYPE } from '@plone/plate/constants';
import config from '@plone/registry';
import TranslateForm from '../components/TranslateForm/TranslateForm';
import {
  getServerConflictError,
  getServerValidationErrors,
} from '../components/Form/validation';
import { getServerRefusal, requireSessionToSave } from '../helpers/saveSession';
import { contentLanguage, type PlateNode } from '../helpers/translations';
import { getTranslationsOrThrow } from '../helpers/translations.server';
import { schemaHasBlocks } from '../components/BlockEditor/initialBlocks';

const SERVER_MANAGED_KEYS = [
  '@id',
  '@components',
  'UID',
  'id',
  'review_state',
  'is_folderish',
  'parent',
];

function stripServerKeys(content: Record<string, unknown>) {
  const clean: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(content)) {
    if (!SERVER_MANAGED_KEYS.includes(key)) clean[key] = value;
  }
  return clean;
}

const TEXT_BLOCK_TYPES = ['slate', 'text', 'title', 'description'];

// Plone blocks adapted to the editor, such as a teaser, start empty: only they
// have an `@type`. Plate's own nodes keep their text and structure, since a
// table without rows or an accordion without panels can't be edited.
function placeholderValueNodes(nodes: unknown): unknown {
  if (!Array.isArray(nodes)) return nodes;
  return nodes.map((node) => {
    if (!node || typeof node !== 'object' || Array.isArray(node)) return node;
    const plateNode = node as PlateNode;
    if (typeof plateNode['@type'] === 'string') {
      // Without the adapted block's '@type', the block adapter renders nothing.
      return {
        type: plateNode.type,
        ...(typeof plateNode.id === 'string' ? { id: plateNode.id } : {}),
        '@type': plateNode['@type'],
        children: [{ text: '' }],
      };
    }
    return {
      ...plateNode,
      ...(Array.isArray(plateNode.children)
        ? { children: placeholderValueNodes(plateNode.children) }
        : {}),
    };
  });
}

function placeholderBlocks(blocks: Record<string, unknown>) {
  const clean: Record<string, unknown> = {};
  for (const [id, block] of Object.entries(blocks)) {
    const blockData = (block ?? {}) as Record<string, unknown>;
    const type = blockData['@type'] as string | undefined;
    if (type === PLATE_TYPE) {
      clean[id] = {
        ...blockData,
        value: placeholderValueNodes(blockData.value),
      };
    } else if (type && TEXT_BLOCK_TYPES.includes(type)) {
      clean[id] = blockData;
    } else {
      clean[id] = { '@type': type };
    }
  }
  return clean;
}

// Own keys only: a `?language=__proto__` must not resolve to a root.
function targetRootOf(
  translations: { root?: Record<string, string> },
  language: string,
): string | undefined {
  const root = translations.root ?? {};
  return language && Object.hasOwn(root, language) ? root[language] : undefined;
}

function validTargetLanguage(source: Content, targetLanguage: string) {
  return targetLanguage !== '' && targetLanguage !== contentLanguage(source);
}

const conflict = () =>
  data(
    { error: 'A translation in this language already exists' },
    { status: 409 },
  );

// plone.app.multilingual raises `KeyError('Translation already exists')`.
function isTranslationExistsError(error: unknown) {
  const { data: body } = (error ?? {}) as {
    data?: { type?: unknown; message?: unknown };
  };
  return (
    body?.type === 'KeyError' &&
    typeof body.message === 'string' &&
    body.message.includes('Translation already exists')
  );
}

export async function loader({
  request,
  context,
}: LoaderFunctionArgs<RouterContextProvider>) {
  await requireAuthCookie(request, context);

  const cli = context.get(ploneClientContext);
  const source = context.get(ploneContentContext);

  const targetLanguage =
    new URL(request.url).searchParams.get('language') || '';

  const [{ data: schema }, translations] = await Promise.all([
    cli.getType({ type: source['@type'] }),
    getTranslationsOrThrow(cli, source),
  ]);

  const targetRoot = targetRootOf(translations, targetLanguage);
  if (!validTargetLanguage(source, targetLanguage) || !targetRoot) {
    throw data('Unknown target language', { status: 400 });
  }

  const existing = (translations.items ?? []).find(
    (item) => item.language === targetLanguage,
  );
  if (existing) {
    throw redirect(`/@@edit${flattenToAppURL(existing['@id'])}`);
  }

  // The trail of the language root the translation is added to.
  const { data: breadcrumbs } = await cli.getBreadcrumbs({ path: targetRoot });

  // A type without blocks gets no blocks fields.
  const initial = {
    '@type': source['@type'],
    title: '',
    // Without it, the field would show the default language of the site.
    ...('language' in schema.properties ? { language: targetLanguage } : {}),
    ...(schemaHasBlocks(schema)
      ? {
          blocks: placeholderBlocks(
            (source.blocks ?? {}) as Record<string, unknown>,
          ),
          blocks_layout: source.blocks_layout ?? { items: [] },
        }
      : {}),
  } as unknown as Content;

  return data(
    flattenToAppURL({
      source,
      schema,
      initial,
      targetLanguage,
      targetRoot,
      breadcrumbs,
    }),
  );
}

export async function action({
  request,
  context,
}: ActionFunctionArgs<RouterContextProvider>) {
  const ended = await requireSessionToSave(request, context);
  if (ended) return ended;

  const cli = context.get(ploneClientContext);
  const source = context.get(ploneContentContext);
  const targetLanguage =
    new URL(request.url).searchParams.get('language') || '';

  const formData = (await request.json()) as Record<string, unknown>;

  let translations;
  try {
    translations = await getTranslationsOrThrow(cli, source);
  } catch (error) {
    const refusal = getServerRefusal(error);
    if (refusal) return refusal;
    throw error;
  }
  const targetRoot = targetRootOf(translations, targetLanguage);
  if (!validTargetLanguage(source, targetLanguage) || !targetRoot) {
    throw data('Unknown target language', { status: 400 });
  }

  // The backend rejects a duplicate too (rolling back the create), but as a
  // 503 KeyError we could only recognise by its message. We already have the
  // translations here, so catch the common case cleanly and leave the message
  // match below for a translation created in the meantime.
  if (
    (translations.items ?? []).some((item) => item.language === targetLanguage)
  ) {
    return conflict();
  }

  // `translation_of` creates and links in one request: if linking fails, the
  // backend rolls back the create, leaving no unlinked copy behind.
  let created;
  try {
    created = await cli.createContent({
      path: flattenToAppURL(targetRoot),
      data: {
        ...stripServerKeys(formData),
        '@type': source['@type'],
        language: targetLanguage,
        translation_of: source.UID,
      } as any,
    });
  } catch (error) {
    const errors = getServerValidationErrors(error);
    if (errors) return data({ errors }, { status: 400 });
    if (isTranslationExistsError(error)) return conflict();
    const refused = getServerConflictError(error);
    if (refused) return data({ error: refused }, { status: 409 });
    const refusal = getServerRefusal(error);
    if (refusal) return refusal;
    throw error;
  }

  return redirect(`/@@edit${flattenToAppURL(created.data['@id'])}`);
}

export default function Translate() {
  const data = useLoaderData<typeof loader>();
  // A form registered for the type replaces the default one.
  const Form =
    config.getComponent({
      name: 'TranslateForm',
      dependencies: [data.source['@type']],
    }).component ?? TranslateForm;
  return <Form {...data} />;
}
