import { useState } from 'react';
import {
  type LoaderFunctionArgs,
  RouterContextProvider,
  useLoaderData,
  useNavigate,
} from 'react-router';
import { requireAuthCookie } from '@plone/react-router';
import config from '@plone/registry';
import { flattenToAppURL } from '@plone/helpers';
import { ContentsTable } from '../components/ContentsTable/ContentsTable';
import Indexes, { defaultIndexes } from '../components/Indexes';
import { ContentsProvider } from '../providers/contents';
import DeleteModal from '../components/DeleteModal/DeleteModal';
import UploadModal from '../components/UploadModal/UploadModal';
import RenameModal from '../components/RenameModal/RenameModal';
import WorkflowModal from '../components/WorkflowModal/WorkflowModal';
import TagsModal from '../components/TagsModal/TagsModal';
import PropertiesModal from '../components/PropertiesModal/PropertiesModal';
import ErrorToast from '@plone/layout/components/Toast/ErrorToast';

import type { TableIndexes } from '../types';

import {
  ploneClientContext,
  ploneContentContext,
} from '@plone/react-router/context';

// This is needed because to prevent circular import loops
export type ContentsLoaderType = typeof loader;

/** The page size when `config.settings.contentsPageSize` is not set. */
export const DEFAULT_CONTENTS_PAGE_SIZE = 10;

function getContentsPageSize() {
  const pageSize = Number(config.settings.contentsPageSize);
  return Number.isInteger(pageSize) && pageSize > 0
    ? pageSize
    : DEFAULT_CONTENTS_PAGE_SIZE;
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export async function loader({
  params,
  request,
  context,
}: LoaderFunctionArgs<RouterContextProvider>) {
  await requireAuthCookie(request, context);
  const b_size = getContentsPageSize();
  const cli = context.get(ploneClientContext);
  const content = context.get(ploneContentContext);

  const path = `/${params['*'] || ''}`;

  const searchParams = new URL(request.url).searchParams;
  const searchableText = searchParams.get('SearchableText') || '';
  const page = searchParams.get('page') || '';
  const sort_on = searchParams.get('sort_on') || 'getObjPositionInParent';
  const sort_order = searchParams.get('sort_order') || 'ascending';

  const searchQuery: Parameters<typeof cli.search>[0]['query'] = {
    path: {
      query: path,
      depth: 1,
    },
    sort_on,
    sort_order,
    metadata_fields: '_all',
    show_inactive: true,
    b_size,
  };
  if (searchableText.length > 0) {
    searchQuery.SearchableText = searchableText + '**';
  }
  if (page.length > 0) {
    searchQuery.b_start = Number(page) * b_size;
  }

  const search = flattenToAppURL(
    (
      await cli.search({
        query: searchQuery,
      })
    ).data,
  );

  return { content, search, searchableText, page, b_size, sort_on, sort_order };
}

const DEFAULT_TABLE_INDEXES: TableIndexes = {
  order: Object.keys(Indexes),
  values: Object.fromEntries(
    Object.entries(Indexes).map(([key, value]) => [
      key,
      {
        ...value,
        selected: defaultIndexes.indexOf(key) !== -1,
      },
    ]),
  ),
  selectedCount: defaultIndexes.length + 1,
};

export default function Contents() {
  const { content } = useLoaderData<typeof loader>();
  const navigate = useNavigate();
  const [indexes, setIndexes] = useState(DEFAULT_TABLE_INDEXES);

  const onSortItems = (_: any, { value }: { value: string }) => {
    const [sort_on, sort_order] = value.split('|');
    const params = new URLSearchParams(window.location.search);

    params.set('sort_on', sort_on);
    params.set('sort_order', sort_order);
    params.delete('page');

    const querystring = params.size > 0 ? '?' + params.toString() : '';
    navigate(`/@@contents${content['@id']}${querystring}`);
  };

  //Indexes

  const onSelectIndex = (index: string) => {
    const new_indexes = { ...indexes };

    new_indexes.values[index].selected = !new_indexes.values[index].selected;
    setIndexes(new_indexes);
  };

  return (
    <main id="main">
      <ContentsProvider>
        <DeleteModal />
        <UploadModal />
        <RenameModal />
        <WorkflowModal />
        <TagsModal />
        <PropertiesModal />
        <ContentsTable
          title={content.title}
          pathname={content['@id']}
          // objectActions={props.objectActions}
          // objectActions={[]}
          // loading={loading}
          indexes={indexes}
          onSelectIndex={onSelectIndex}
          sortItems={(id) => onSortItems(undefined, { value: id })}
          // addableTypes={props.addableTypes}
        />
      </ContentsProvider>
    </main>
  );
}

//todo: fix handling errors with toast
export function ErrorBoundary() {
  const queue = config.getUtility({ name: 'queue', type: 'toast' }).method();
  return ErrorToast(queue);
}
