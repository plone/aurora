import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { Value } from 'platejs';
import rendererConfig from '../../config/presets/somersault-renderer';
import { PlateRenderer } from '../editor';
import { diffValues, PlateDiff } from './index';

const node = (id: string, type: string, text: string) => ({
  id,
  type,
  children: [{ text }],
});

const base: Value = [
  node('a', 'p', 'A small team'),
  node('b', 'h2', 'Contact'),
  node('c', 'blockquote', 'Hi'),
];
const compare: Value = [
  node('a', 'p', 'A growing team'),
  node('b', 'h3', 'Contact'),
  node('c', 'blockquote', 'Hi'),
];

const renderPage = () =>
  renderToString(<PlateRenderer editorConfig={rendererConfig} value={base} />);

const renderDiff = (view: 'unified' | 'split') =>
  renderToString(
    <PlateDiff
      value={diffValues(base, compare, rendererConfig)}
      editorConfig={rendererConfig}
      view={view}
      describe={(_node, { type }) => ({ title: type })}
      sideLabels={{ base: 'Base', compare: 'Compare' }}
      emptyLabel="Not in this version"
    />,
  );

describe('PlateDiff', () => {
  it('marks the changes in the document', () => {
    const html = renderDiff('unified');
    expect(html).toMatch(/<del[^>]*>.*small.*<\/del>/);
    expect(html).toMatch(/<ins[^>]*>.*growing.*<\/ins>/);
    expect(renderDiff('split')).toContain('Compare');
  });

  // The server renders all pages with the same plugins.
  it('does not change how the pages render', () => {
    const page = renderPage();
    expect(page.match(/block-inner-container/g)).toHaveLength(3);
    renderDiff('unified');
    renderDiff('split');
    expect(renderPage()).toBe(page);
  });
});
