import type { Heading } from '@platejs/toc';

import { TITLE_BLOCK_TYPE } from './title';

/**
 * The slug of a heading title, made like the one of Volto's table of contents
 * (`normalizeString` and `github-slugger`): lowercase, without accents and
 * punctuation, with hyphens for spaces. Unlike `github-slugger`, it trims the
 * spaces around the title first.
 */
export function slugifyHeading(title: string) {
  return title
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim()
    .replace(/[^\p{L}\p{M}\p{N}\p{Pc} -]/gu, '')
    .replace(/ /g, '-');
}

/**
 * The anchors of the headings, by heading id: the slug of the title, as in
 * Volto's table of contents. A title used twice gets `-1`, `-2`, … appended,
 * and a title without letters falls back to the heading id. Headings without
 * an id get no anchor, and neither does the document title, since it renders
 * no `id` and is at the top of the page anyway.
 */
export function getHeadingAnchors(headings: Heading[]) {
  const anchors = new Map<string, string>();
  const used = new Set<string>();

  for (const heading of headings) {
    if (!heading.id || heading.type === TITLE_BLOCK_TYPE) continue;

    const base = slugifyHeading(heading.title) || heading.id;
    let anchor = base;
    for (let i = 1; used.has(anchor); i++) anchor = `${base}-${i}`;
    used.add(anchor);
    anchors.set(heading.id, anchor);
  }

  return anchors;
}
