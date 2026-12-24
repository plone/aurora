import { describe, expect, it } from 'vitest';
import type { Content } from '@plone/types';
import {
  compareContent,
  compareFields,
  htmlToText,
  type CompareOptions,
} from './compareVersions';
import { node, page, schema } from './fixtures';

const options: CompareOptions = {
  schema,
  blocksConfig: {
    video: {
      id: 'video',
      title: 'Video',
      blockSchema: {
        title: 'Video',
        fieldsets: [{ id: 'default', title: 'Default', fields: ['url'] }],
        properties: { url: { title: 'Video URL' } },
        required: [],
      },
    } as any,
    broken: {
      id: 'broken',
      title: 'Broken',
      blockSchema: () => {
        throw new Error('Only works in the editor');
      },
    } as any,
  },
  formatDate: (value) => `<${value}>`,
  t: (key) => key.split('.').pop() ?? key,
};

const fields = (base: object, compare: object) =>
  compareFields(base as Content, compare as Content, options);
const content = (base: Content, compare: Content) =>
  compareContent(base, compare, options);
const summary = (changes: ReturnType<typeof content>) =>
  changes.map(({ label, kind }) => `${label}: ${kind}`);

describe('compareFields', () => {
  it('marks the words that changed', () => {
    expect(
      fields({ title: 'A small team' }, { title: 'A growing team' }),
    ).toEqual([
      {
        key: 'title',
        label: 'Title',
        kind: 'changed',
        parts: [
          { value: 'A ' },
          { value: 'small', removed: true },
          { value: 'growing', added: true },
          { value: ' team' },
        ],
      },
    ]);
  });

  it('shows values as text, in the order of the form', () => {
    const changes = fields(
      { subjects: [], effective: null, exclude_from_nav: false },
      {
        subjects: ['team', { title: 'Bonn', token: 'bonn' }],
        effective: '2026-06-10T12:00:00',
        exclude_from_nav: true,
      },
    );
    expect(changes.map(({ label, kind }) => [label, kind])).toEqual([
      ['Tags', 'added'],
      ['Publishing Date', 'added'],
      ['Exclude from navigation', 'changed'],
    ]);
    expect(changes[0].parts).toEqual([{ value: 'team\nBonn', added: true }]);
    expect(changes[1].parts?.[0].value).toBe('<2026-06-10T12:00:00>');
  });

  it('leaves out the change note, and files that only got a new URL', () => {
    const image = { filename: 'a.png', size: 10 };
    expect(
      fields(
        { changeNote: 'a', image: { ...image, download: '/@@images/1' } },
        { changeNote: 'b', image: { ...image, download: '/@@images/2' } },
      ),
    ).toEqual([]);
  });

  it('tells when only the markup of a rich text changed', () => {
    expect(
      fields(
        { text: { data: '<p>Hi</p>' } },
        { text: { data: '<h2>Hi</h2>' } },
      ),
    ).toEqual([{ key: 'text', label: 'Text', kind: 'changed' }]);
  });
});

describe('htmlToText', () => {
  it('gives a line per block, without tags', () => {
    expect(
      htmlToText(
        '<h2>Fish &amp; chips</h2>\n<p>It&#39;s <b>good</b><br/>Yes</p>',
      ),
    ).toBe("Fish & chips\nIt's good\nYes");
    expect(htmlToText('&#x110000;')).toBe('&#x110000;');
  });
});

describe('compareContent', () => {
  const a = node('a', 'p', 'First');
  const b = node('b', 'p', 'Second');

  it('has no changes for the same content, whatever the order of the keys', () => {
    expect(
      content(
        page({}, [a, b]),
        page({}, [a, { children: [{ text: 'Second' }], type: 'p', id: 'b' }]),
      ),
    ).toEqual([]);
  });

  it('finds changed, added and removed elements', () => {
    const quote = node('q', 'blockquote', 'A quote');
    expect(
      summary(
        content(
          page({}, [a, b, node('c', 'h2', 'Gone')]),
          page({}, [node('a', 'p', 'First one'), quote, b]),
        ),
      ),
    ).toEqual(['p: changed', 'blockquote: added', 'h2: removed']);
  });

  it('compares the elements replaced at the same position', () => {
    // Without the same ids, as after a conversion.
    const changes = content(
      page({}, [node('1', 'p', 'Our old office'), a]),
      page({}, [node('2', 'p', 'Our new office'), a]),
    );
    expect(summary(changes)).toEqual(['p: changed']);
    expect(changes[0].parts).toContainEqual({ value: 'new', added: true });
  });

  it('shows an element that moved as removed and added', () => {
    expect(summary(content(page({}, [a, b]), page({}, [b, a]))).sort()).toEqual(
      ['p: added', 'p: removed'],
    );
  });

  it('tells when only the formatting or the type changed', () => {
    const bold = { ...a, children: [{ text: 'First', bold: true }] };
    expect(content(page({}, [a]), page({}, [bold]))).toMatchObject([
      { label: 'p', kind: 'changed' },
    ]);
    const [change] = content(
      page({}, [a]),
      page({}, [node('a', 'h2', 'First')]),
    );
    expect(change).toMatchObject({ label: 'p → h2', kind: 'changed' });
    expect(change.parts).toBeUndefined();
  });

  it('shows the target of a link', () => {
    const link = (url: string) => ({
      id: 'l',
      type: 'p',
      children: [
        { text: 'See ' },
        { type: 'a', url, children: [{ text: 'this' }] },
        { text: '.' },
      ],
    });
    const [change] = content(page({}, [link('/a')]), page({}, [link('/b')]));
    const base = change.parts?.filter((part) => !part.added);
    expect(base?.map(({ value }) => value).join('')).toBe('See this (/a).');
  });

  it('leaves out the title, the description and empty paragraphs', () => {
    expect(
      content(
        page({}, [node('t', 'title', 'A'), a]),
        page({}, [node('t', 'title', 'B'), a, node('e', 'p', '')]),
      ),
    ).toEqual([]);
  });

  it('shows the settings of a block with their titles', () => {
    const block = (data: object) => ({
      id: 'v',
      type: 'ploneBlock',
      children: [{ text: '' }],
      ...data,
    });
    const text = (parts?: { value: string; removed?: boolean }[]) =>
      parts
        ?.filter((part) => !part.removed)
        .map(({ value }) => value)
        .join('');
    const [video] = content(
      page({}, [block({ '@type': 'video', url: 'a' })]),
      page({}, [block({ '@type': 'video', url: 'b', openInNewTab: true })]),
    );
    expect(video.label).toBe('Video');
    expect(text(video.parts)).toBe('Video URL: b\nOpen In New Tab: yes');

    const [broken] = content(
      page({}, []),
      page({}, [block({ '@type': 'broken', size: 'l' })]),
    );
    expect(text(broken.parts)).toBe('Size: l');
  });

  it('compares classic blocks, also with the document they became', () => {
    const classic = (text: string) =>
      ({
        blocks: {
          t: { '@type': 'title' },
          s: {
            '@type': 'slate',
            value: [{ type: 'p', children: [{ text }] }],
          },
        },
        blocks_layout: { items: ['t', 's'] },
      }) as unknown as Content;
    expect(content(classic('First'), page({}, [a]))).toEqual([]);
    expect(summary(content(classic('First'), classic('Other')))).toEqual([
      'p: changed',
    ]);
  });
});
