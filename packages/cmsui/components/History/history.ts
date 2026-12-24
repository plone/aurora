import type { GetHistoryResponse } from '@plone/types';

export type HistoryEntry = GetHistoryResponse[number];

/** An entry of an edit, which has a version of the content. */
export type VersionEntry = Extract<HistoryEntry, { version: number }>;

export const isVersionEntry = (entry: HistoryEntry): entry is VersionEntry =>
  'version' in entry;

/** The entries with a version, the newest first. */
export const versionEntries = (history: GetHistoryResponse): VersionEntry[] =>
  history.filter(isVersionEntry);

/** Who made the change: the full name, or else the user's id. */
export const actorName = ({ actor }: HistoryEntry) =>
  actor?.fullname || actor?.username || actor?.id || '';

/**
 * For each entry, the title of the workflow state that the content had before
 * it. The history has the newest entries first.
 */
export function previousStates(
  history: GetHistoryResponse,
): (string | undefined)[] {
  const previous: (string | undefined)[] = new Array(history.length);
  let title: string | undefined;
  for (let index = history.length - 1; index >= 0; index--) {
    const entry = history[index];
    if ('state_title' in entry && entry.state_title) {
      previous[index] = title;
      title = entry.state_title;
    }
  }
  return previous;
}

/**
 * The state that a workflow entry led to: "Private → Published", or only
 * "Private" when there was none before, as when the content was created.
 */
export function stateChange(entry: HistoryEntry, previous?: string): string {
  if (!('state_title' in entry) || !entry.state_title) return '';
  return entry.action && previous
    ? `${previous} → ${entry.state_title}`
    : entry.state_title;
}

/** The version before the given one, if the history has it. */
export function previousVersion(
  versions: VersionEntry[],
  version: number,
): VersionEntry | undefined {
  const index = versions.findIndex((entry) => entry.version === version);
  return index === -1 ? undefined : versions[index + 1];
}

/**
 * The versions to compare, from the `base` and `compare` query parameters:
 * by default the last version, with the one before. Undefined without two
 * versions.
 */
export function versionsToCompare(
  versions: VersionEntry[],
  params: URLSearchParams,
): { base: number; compare: number } | undefined {
  if (versions.length < 2) return undefined;
  const find = (name: string) => {
    const value = params.get(name);
    return versions.find((entry) => String(entry.version) === value)?.version;
  };
  const compare = find('compare') ?? versions[0].version;
  const base =
    find('base') ??
    previousVersion(versions, compare)?.version ??
    versions[versions.length - 1].version;
  return { base, compare };
}

/** The path of the view that compares two versions. */
export const reviewChangesPath = (
  path: string,
  base: number,
  compare: number,
) => `/@@diff${path}?base=${base}&compare=${compare}`;

const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ['year', 31_536_000],
  ['month', 2_592_000],
  ['week', 604_800],
  ['day', 86_400],
  ['hour', 3_600],
  ['minute', 60],
];

/** A time as seen from another one: "2 minutes ago". */
export function relativeTime(time: string, now: string, locale: string) {
  const seconds = Math.round((Date.parse(time) - Date.parse(now)) / 1000);
  if (Number.isNaN(seconds)) return time;
  const format = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' });
  const [unit, size] = UNITS.find(
    ([, unitSize]) => Math.abs(seconds) >= unitSize,
  ) ?? ['second' as const, 1];
  // The time of an entry can be ahead of the clock by a moment.
  return format.format(Math.trunc(Math.min(seconds, 0) / size), unit);
}
