import { describe, expect, it } from 'vitest';
import type { Content } from '@plone/types';
import {
  compareFields,
  describeChanges,
  documentOf,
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

describe('documentOf', () => {
  it('leaves out the title and the description', () => {
    const title = { '@type': 'title', ...node('t', 'ploneBlock', '') };
    const a = node('a', 'p', 'First');
    expect(documentOf(page({}, [node('d', 'title', 'A'), title, a]))).toEqual([
      a,
    ]);
    expect(documentOf({} as Content)).toEqual([]);
  });
});

describe('describeChanges', () => {
  const describeNode = describeChanges(options);
  const update = (
    properties: Record<string, unknown>,
    newProperties: Record<string, unknown>,
  ) => ({ type: 'update' as const, properties, newProperties });

  it('names what was added and removed', () => {
    expect(
      describeNode(node('a', 'blockquote', 'Hi') as any, { type: 'insert' }),
    ).toEqual({ title: 'added', name: 'blockquote' });
    expect(describeNode({ text: 'Hi' }, { type: 'delete' })).toEqual({
      title: 'removed',
    });
  });

  it('names a change of the formatting', () => {
    expect(
      describeNode({ text: 'Hi' }, update({ bold: undefined }, { bold: true })),
    ).toEqual({
      title: 'changed',
      name: undefined,
      properties: [{ label: 'bold', from: 'no', to: 'yes' }],
    });
    expect(
      describeNode(
        node('a', 'h2', 'Hi') as any,
        update({ type: 'p' }, { type: 'h2', align: 'center' }),
      ).properties,
    ).toEqual([
      { label: 'type', from: 'p', to: 'h2' },
      { label: 'align', from: 'noValue', to: 'center' },
    ]);
  });

  it('shows the settings of a block with their titles', () => {
    const block = (type: string) =>
      ({ ...node('v', 'ploneBlock', ''), '@type': type }) as any;
    expect(
      describeNode(block('video'), update({ url: 'a' }, { url: 'b' })),
    ).toEqual({
      title: 'changed',
      name: 'Video',
      properties: [{ label: 'Video URL', from: 'a', to: 'b' }],
    });
    // Its schema only works in the editor.
    expect(
      describeNode(block('broken'), update({ size: 'l' }, { size: 's' }))
        .properties,
    ).toEqual([{ label: 'size', from: 'l', to: 's' }]);
  });
});
