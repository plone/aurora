import { describe, expect, it } from 'vitest';

import { CalloutElementStatic } from './callout-node-static';
import { BlockInnerContainer } from './block-inner-container';
import { ParagraphElement } from './paragraph-node';

describe('block inner container', () => {
  it('wraps paragraph children in a block-inner-container', () => {
    const element = ParagraphElement({
      attributes: { 'data-slate-node': 'element' },
      children: 'Paragraph body',
    } as any);

    expect(element.props.children.type.name).toBe('BlockInnerContainer');
    expect(element.props.children.props.children).toBe('Paragraph body');
  });

  it('renders data-surface only for a surface', () => {
    expect(BlockInnerContainer({}).props['data-surface']).toBeUndefined();
    expect(BlockInnerContainer({ surface: 'callout' }).props).toMatchObject({
      className: 'block-inner-container',
      'data-surface': 'callout',
    });
  });

  it('marks the static callout as a surface', () => {
    const element = CalloutElementStatic({
      attributes: { 'data-slate-node': 'element' },
      children: 'Callout body',
      element: { type: 'callout', children: [{ text: '' }] },
    } as any);

    const container = element.props.children;
    expect(container.type).toBe(BlockInnerContainer);
    expect(container.props.surface).toBe('callout');
  });
});
