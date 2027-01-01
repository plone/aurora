import { describe, expect, it } from 'vitest';
import { migrateVoltoCodeBlock } from './volto-code-block';

describe('migrateVoltoCodeBlock', () => {
  it('converts a volto-code-block block to a Plate code block', () => {
    expect(
      migrateVoltoCodeBlock({
        '@type': 'codeBlock',
        code: 'def greet(name):\n    return f"Hello {name}"\n',
        language: 'python',
        style: 'dark',
        showLineNumbers: true,
        wrapLongLines: true,
        lineNbr: 1,
      }),
    ).toEqual([
      {
        type: 'code_block',
        lang: 'python',
        children: [
          { type: 'code_line', children: [{ text: 'def greet(name):' }] },
          {
            type: 'code_line',
            children: [{ text: '    return f"Hello {name}"' }],
          },
        ],
      },
    ]);
  });

  it('keeps empty lines and normalizes Windows line endings', () => {
    expect(
      migrateVoltoCodeBlock({
        '@type': 'codeBlock',
        code: 'a\r\n\r\nb',
        language: 'bash',
      })[0]?.children,
    ).toEqual([
      { type: 'code_line', children: [{ text: 'a' }] },
      { type: 'code_line', children: [{ text: '' }] },
      { type: 'code_line', children: [{ text: 'b' }] },
    ]);
  });

  it.each([
    ['plain', 'plaintext'],
    ['jsx', 'javascript'],
    ['tsx', 'typescript'],
    ['xml', 'html'],
    ['dockerfile', 'dockerfile'],
    ['nginx', 'nginx'],
  ])('maps the %s language to %s', (language, lang) => {
    expect(
      migrateVoltoCodeBlock({ '@type': 'codeBlock', code: 'x', language })[0],
    ).toMatchObject({ lang });
  });

  it('leaves the language out when the block has none', () => {
    expect(
      migrateVoltoCodeBlock({ '@type': 'codeBlock', code: 'x' })[0],
    ).not.toHaveProperty('lang');
  });

  it('adds the caption as paragraphs after the code block', () => {
    expect(
      migrateVoltoCodeBlock({
        '@type': 'codeBlock',
        code: 'ls',
        language: 'bash',
        caption_title: 'List files',
        caption_description: 'Run it in the project folder.',
      }).slice(1),
    ).toEqual([
      { type: 'p', children: [{ text: 'List files', bold: true }] },
      { type: 'p', children: [{ text: 'Run it in the project folder.' }] },
    ]);
  });

  it('drops a block without code, but keeps its caption', () => {
    expect(migrateVoltoCodeBlock({ '@type': 'codeBlock', code: '\n' })).toEqual(
      [],
    );
    expect(
      migrateVoltoCodeBlock({ '@type': 'codeBlock', caption_title: 'Title' }),
    ).toEqual([{ type: 'p', children: [{ text: 'Title', bold: true }] }]);
  });

  it('gives its theme to the code and the caption', () => {
    expect(
      migrateVoltoCodeBlock({
        '@type': 'codeBlock',
        theme: 'grey',
        code: 'ls',
        caption_title: 'List files',
        caption_description: 'Run it in the project folder.',
      }),
    ).toMatchObject([
      { type: 'code_block', theme: 'grey' },
      { type: 'p', theme: 'grey' },
      { type: 'p', theme: 'grey' },
    ]);
  });

  it('ignores other blocks', () => {
    expect(migrateVoltoCodeBlock({ '@type': 'slate', code: 'x' })).toEqual([]);
  });
});
