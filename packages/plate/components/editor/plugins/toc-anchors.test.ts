import { describe, expect, it } from 'vitest';

import { getHeadingAnchors, slugifyHeading } from './toc-anchors';

const heading = (id: string, title: string, type = 'h2') => ({
  depth: 2,
  id,
  path: [0],
  title,
  type,
});

describe('slugifyHeading', () => {
  it('makes the slugs of Volto’s table of contents', () => {
    expect(slugifyHeading('Text Heading H2')).toBe('text-heading-h2');
    expect(slugifyHeading('Inline Styles')).toBe('inline-styles');
  });

  it('drops accents and punctuation', () => {
    expect(slugifyHeading('Projektübersicht: Ziele & Termine!')).toBe(
      'projektubersicht-ziele--termine',
    );
  });

  it('keeps letters of other scripts', () => {
    expect(slugifyHeading('Привет мир')).toBe('привет-мир');
  });
});

describe('getHeadingAnchors', () => {
  it('numbers titles used more than once', () => {
    const anchors = getHeadingAnchors([
      heading('a', 'Intro'),
      heading('b', 'Intro'),
      heading('c', 'Intro'),
    ]);

    expect([...anchors.values()]).toEqual(['intro', 'intro-1', 'intro-2']);
  });

  it('falls back to the heading id for titles without letters', () => {
    expect(getHeadingAnchors([heading('x1', '!!!')]).get('x1')).toBe('x1');
  });

  it('gives the document title no anchor', () => {
    const anchors = getHeadingAnchors([
      heading('t', 'Project Goals', 'title'),
      heading('a', 'Project Goals'),
    ]);

    expect(anchors.has('t')).toBe(false);
    // The title does not take the slug of a heading with the same text.
    expect(anchors.get('a')).toBe('project-goals');
  });

  it('skips headings without an id', () => {
    const anchors = getHeadingAnchors([
      heading(undefined as unknown as string, 'Intro'),
      heading('a', 'Intro'),
    ]);

    expect([...anchors.entries()]).toEqual([['a', 'intro']]);
  });
});
