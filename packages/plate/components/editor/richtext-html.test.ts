import { describe, expect, it } from 'vitest';
import { createSlateEditor, type Value } from 'platejs';

import { BaseBasicBlocksKit } from './plugins/basic-blocks-base-kit';
import { BaseBasicMarksKit } from './plugins/basic-marks-base-kit';
import { BaseLinkKit } from './plugins/link-base-kit';
import { BaseListKit } from './plugins/list-base-kit';
import { htmlToValue, valueToHtml } from './richtext-html';

/** The value as the editor holds it, after Plate normalizes it on mount. */
const normalized = (value: Value): Value => {
  const editor = createSlateEditor({
    plugins: [
      ...BaseBasicBlocksKit,
      ...BaseBasicMarksKit,
      ...BaseLinkKit,
      ...BaseListKit,
    ],
    value,
  });
  editor.tf.normalize({ force: true });
  return editor.children;
};

describe('htmlToValue and valueToHtml', () => {
  it.each([
    ['a paragraph', '<p>Some text</p>'],
    ['paragraphs', '<p>One</p><p>Two</p>'],
    ['headings', '<h2>Two</h2><h3>Three</h3><h4>Four</h4>'],
    [
      'bold and italic text',
      '<p>Some <strong>bold</strong>, <em>italic</em> and <strong><em>both</em></strong></p>',
    ],
    [
      'links',
      '<p>See <a href="https://plone.org">Plone</a> and <a href="/news" target="_blank">news</a></p>',
    ],
    ['line breaks', '<p>One<br>Two</p>'],
    ['a bulleted list', '<ul><li>One</li><li>Two</li></ul>'],
    ['a numbered list', '<ol><li>One</li><li>Two</li></ol>'],
    [
      'a numbered list from 3',
      '<ol start="3"><li>Three</li><li>Four</li></ol>',
    ],
    [
      'nested lists',
      '<ul><li>One<ul><li>One.one</li><li>One.two<ol><li>Deep</li></ol></li></ul></li><li>Two</li></ul>',
    ],
    [
      'lists next to each other',
      '<ul><li>Bullet</li></ul><ol><li>Number</li></ol><p>After</p>',
    ],
    ['escaped text', '<p>1 &lt; 2 &amp;&amp; "quoted" &gt; 0</p>'],
    [
      'escaped attributes',
      '<p><a href="/search?a=1&amp;b=&quot;2&quot;">search</a></p>',
    ],
  ])('round-trips %s', (_name, html) => {
    const { value, unsupported } = htmlToValue(html);
    expect(unsupported).toEqual([]);
    expect(valueToHtml(value)).toBe(html);
  });

  it.each([
    ['a paragraph', '<p>Some <strong>text</strong></p>'],
    [
      'a numbered list from 3',
      '<ol start="3"><li>Three</li><li>Four</li></ol>',
    ],
    [
      'nested lists',
      '<ul><li>One<ul><li>One.one</li></ul></li><li>Two</li></ul><ol><li>A</li><li>B</li></ol>',
    ],
    ['links', '<p><a href="https://plone.org">Plone</a></p>'],
  ])(
    'gives the same HTML for %s after Plate normalizes the value',
    (_name, html) => {
      expect(valueToHtml(normalized(htmlToValue(html).value))).toBe(html);
    },
  );
});

describe('htmlToValue', () => {
  it('builds Plate list items', () => {
    expect(
      htmlToValue('<ol start="2"><li>A<ul><li>B</li></ul></li></ol>').value,
    ).toEqual([
      {
        type: 'p',
        listStyleType: 'decimal',
        indent: 1,
        listRestartPolite: 2,
        children: [{ text: 'A' }],
      },
      {
        type: 'p',
        listStyleType: 'disc',
        indent: 2,
        children: [{ text: 'B' }],
      },
    ]);
  });

  it('gives one empty paragraph for no HTML', () => {
    const empty = [{ type: 'p', children: [{ text: '' }] }];
    expect(htmlToValue('').value).toEqual(empty);
    expect(htmlToValue(undefined).value).toEqual(empty);
    expect(htmlToValue('  \n ').value).toEqual(empty);
  });

  it('makes paragraphs of text outside of blocks', () => {
    expect(htmlToValue('plain <b>text</b>').value).toEqual([
      {
        type: 'p',
        children: [{ text: 'plain ' }, { text: 'text', bold: true }],
      },
    ]);
  });

  it('ignores the whitespace that formats the HTML', () => {
    const html =
      '\n<ul>\n  <li>\n    One\n  </li>\n</ul>\n<p>  Two  words </p>\n';
    expect(valueToHtml(htmlToValue(html).value)).toBe(
      '<ul><li>One</li></ul><p>Two words</p>',
    );
  });

  it('joins the paragraphs of a list item with line breaks', () => {
    expect(
      valueToHtml(htmlToValue('<ul><li><p>One</p><p>Two</p></li></ul>').value),
    ).toBe('<ul><li>One<br>Two</li></ul>');
  });

  it('keeps the text of spans without reporting them', () => {
    const { value, unsupported } = htmlToValue(
      '<p><span style="color: red">red</span> text</p>',
    );
    expect(valueToHtml(value)).toBe('<p>red text</p>');
    expect(unsupported).toEqual([]);
  });

  it('moves headings to the levels the editor has, and reports them', () => {
    const { value, unsupported } = htmlToValue(
      '<h1>One</h1><h5>Five</h5><h6>Six</h6>',
    );
    expect(valueToHtml(value)).toBe('<h2>One</h2><h4>Five</h4><h4>Six</h4>');
    expect(unsupported).toEqual(['h1', 'h5', 'h6']);
  });

  it('keeps the text of unsupported elements and reports them', () => {
    const { value, unsupported } = htmlToValue(
      '<div><p>In a <u>div</u></p></div><table><tr><td>Cell</td></tr></table><blockquote>Quote</blockquote>',
    );
    expect(valueToHtml(value)).toBe('<p>In a div</p><p>Cell</p><p>Quote</p>');
    expect(unsupported).toEqual([
      'blockquote',
      'div',
      'table',
      'tbody',
      'td',
      'tr',
      'u',
    ]);
  });

  it('drops images, embeds and scripts with their content, and reports them', () => {
    const { value, unsupported } = htmlToValue(
      '<p>Before<img src="a.png" alt="An image"></p><script>alert(1)</script><iframe src="x"></iframe><p>After</p>',
    );
    expect(valueToHtml(value)).toBe('<p>Before</p><p>After</p>');
    expect(unsupported).toEqual(['iframe', 'img', 'script']);
  });
});

describe('valueToHtml', () => {
  it('gives an empty string for a value without text', () => {
    expect(valueToHtml([{ type: 'p', children: [{ text: '' }] }])).toBe('');
    expect(
      valueToHtml([
        { type: 'p', children: [{ text: ' ' }] },
        { type: 'h2', children: [{ text: '' }] },
      ]),
    ).toBe('');
  });

  it('keeps empty paragraphs between text', () => {
    expect(
      valueToHtml([
        { type: 'p', children: [{ text: 'One' }] },
        { type: 'p', children: [{ text: '' }] },
        { type: 'p', children: [{ text: 'Two' }] },
      ]),
    ).toBe('<p>One</p><p></p><p>Two</p>');
  });

  it('writes list items that are headings as headings in the item', () => {
    expect(
      valueToHtml([
        {
          type: 'h3',
          listStyleType: 'disc',
          indent: 1,
          children: [{ text: 'Heading' }],
        },
      ]),
    ).toBe('<ul><li><h3>Heading</h3></li></ul>');
  });

  it('starts a new list when a numbered list restarts', () => {
    expect(
      valueToHtml([
        {
          type: 'p',
          listStyleType: 'decimal',
          indent: 1,
          children: [{ text: 'A' }],
        },
        {
          type: 'p',
          listStyleType: 'decimal',
          indent: 1,
          listRestart: 1,
          children: [{ text: 'B' }],
        },
      ]),
    ).toBe('<ol><li>A</li></ol><ol><li>B</li></ol>');
  });

  it('writes other blocks as paragraphs', () => {
    expect(
      valueToHtml([{ type: 'blockquote', children: [{ text: 'Quote' }] }]),
    ).toBe('<p>Quote</p>');
  });
});
