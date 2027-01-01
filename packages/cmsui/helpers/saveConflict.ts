import type PloneClient from '@plone/client';
import { flattenToAppURL, isDeepEqual } from '@plone/helpers';
import { MAIN_REGION } from '@plone/plate/constants';
import type { Content } from '@plone/types';
import {
  actorName,
  reviewChangesPath,
  versionEntries,
} from '../components/History/history';

/**
 * The key, in the data that a form saves, of what the changed fields and
 * `modified` were when the form opened.
 */
export const ORIGINAL = '@original';

type Values = Record<string, unknown>;

/** What to tell a user whose save would overwrite someone else's changes. */
export interface SaveConflict {
  /** Who saved the item last, and when, if its history has it. */
  name?: string;
  date?: string;
  /** The view with the changes since the form opened. */
  changesPath?: string;
}

/** The data to save, with the original values of the fields in it. */
export const withOriginal = (changes: Values, original: Values): Values => ({
  ...changes,
  [ORIGINAL]: Object.fromEntries(
    [...Object.keys(changes), 'modified'].map((name) => [name, original[name]]),
  ),
});

/** Splits the data that a form sends into the changes and the original values. */
export function splitOriginal(data: Values): {
  changes: Values;
  original?: Values;
} {
  const { [ORIGINAL]: original, ...changes } = data;
  return {
    changes,
    original:
      original && typeof original === 'object'
        ? (original as Values)
        : undefined,
  };
}

type Node = Values & { children: unknown[] };

const isNode = (value: unknown): value is Node =>
  !!value && Array.isArray((value as Values).children);

const withoutIds = (node: unknown): unknown => {
  if (!isNode(node)) return node;
  return {
    ...node,
    id: undefined,
    children: node.children.map(withoutIds),
  };
};

const isEmptyParagraph = (node: unknown) =>
  isNode(node) &&
  node.type === 'p' &&
  node.children.every((child) => (child as Values)?.text === '');

/**
 * A field's value, without what the blocks editor changes when it opens: it
 * gives the nodes random ids, and ends the document with an empty paragraph.
 */
function comparable(name: string, value: unknown): unknown {
  const region = (value as Record<string, Values> | null | undefined)?.[
    MAIN_REGION
  ];
  if (name !== 'blocks' || !Array.isArray(region?.value)) return value ?? null;
  const nodes = [...region.value];
  while (isEmptyParagraph(nodes.at(-1))) nodes.pop();
  return {
    ...(value as Values),
    [MAIN_REGION]: { ...region, value: nodes.map(withoutIds) },
  };
}

/**
 * Whether saving `changes` would overwrite values that are newer than the ones
 * that the form opened with. Plone also changes `modified` when the item is
 * published, or when items are added to it, so the fields decide. Without a new
 * `modified`, a different value comes from other content, such as the title of
 * a linked item.
 */
export function overwritesChanges(
  changes: Values,
  original: Values,
  content: Content,
): boolean {
  if (content.modified === original.modified) return false;
  // As JSON, like the values of the form.
  const current: Values = JSON.parse(JSON.stringify(flattenToAppURL(content)));
  return Object.entries(changes).some(([name, value]) => {
    const now = comparable(name, current[name]);
    return (
      !isDeepEqual(now, comparable(name, original[name])) &&
      // The same change, as after a save whose answer got lost.
      !isDeepEqual(now, comparable(name, value))
    );
  });
}

/** Who saved the item last, and where to see what changed since `modified`. */
export async function describeConflict(
  cli: PloneClient,
  path: string,
  modified: unknown,
): Promise<SaveConflict> {
  try {
    const { data } = await cli.getHistory({ path: path.replace(/^\//, '') });
    const versions = versionEntries(data);
    // The version is stored a moment after the change.
    const opened = Date.parse(String(modified)) + 1000;
    const [last] = versions;
    if (!last || !(Date.parse(last.time) > opened)) return {};
    const base = versions.find(({ time }) => Date.parse(time) <= opened);
    return {
      name: actorName(last),
      date: last.time,
      changesPath: base && reviewChangesPath(path, base.version, last.version),
    };
  } catch {
    // Not all types have versions, and not every editor may see them.
    return {};
  }
}
