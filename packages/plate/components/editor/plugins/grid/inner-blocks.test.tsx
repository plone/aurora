import config from '@plone/registry';
import { render, screen } from '@testing-library/react';
import { useBlockContainer } from '@plone/helpers';
import { createSlateEditor, type Value } from 'platejs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import {
  GridColumnContext,
  GridRenderProvider,
} from '../../../ui/grid-node-static';
import { BaseBasicBlocksKit } from '../basic-blocks-base-kit';
import { enhanceInnerBlockSchema } from '../containers';
import { BaseGridColumnPlugin, BaseGridPlugin } from './grid-plugin';

// The grid only gives its blocks a theme when it offers one.
const blocks = config.blocks as unknown as Record<string, unknown>;
const saved: Record<string, unknown> = {};

beforeAll(() => {
  for (const key of ['themes', 'plateBlocksConfig']) saved[key] = blocks[key];
  blocks.themes = [
    { name: 'default', label: 'Default', style: {} },
    { name: 'grey', label: 'Grey', style: {} },
  ];
  blocks.plateBlocksConfig = { grid: {} };
});

afterAll(() => {
  Object.assign(blocks, saved);
});

const imageSchema = () => ({
  title: 'Image',
  fieldsets: [
    {
      id: 'default',
      title: 'Default',
      fields: ['url', 'alt', 'blockWidth', 'align', 'size'],
    },
  ],
  properties: {
    url: {},
    alt: {},
    blockWidth: {},
    align: {},
    size: {},
  },
  required: [],
});

const teaserSchema = () => ({
  title: 'Teaser',
  fieldsets: [
    { id: 'default', title: 'Default', fields: ['href', 'align', 'theme'] },
  ],
  properties: { href: {}, align: {}, theme: {} },
  required: [],
});

const image = {
  type: 'ploneBlock',
  '@type': 'image',
  children: [{ text: '' }],
};
const grid = {
  type: 'grid',
  id: 'g',
  gap: 'm',
  stack: true,
  children: [
    { type: 'grid_column', id: 'a', size: 2, children: [image] },
    {
      type: 'grid_column',
      id: 'b',
      size: 1,
      children: [{ type: 'p', children: [{ text: 'B' }] }],
    },
  ],
};

const createEditor = (options: Record<string, unknown> = {}) =>
  createSlateEditor({
    plugins: [
      ...BaseBasicBlocksKit,
      BaseGridPlugin.configure({ options }),
      BaseGridColumnPlugin,
    ],
    value: structuredClone([grid, image]) as Value,
  });

describe('the settings of blocks inside a grid', () => {
  it('leaves out the size and alignment of images, with a note', () => {
    const schema = enhanceInnerBlockSchema(
      createEditor(),
      [0, 0, 0],
      imageSchema() as any,
      'image',
    );
    expect(schema.fieldsets[0].fields).toEqual(['url', 'alt']);
    expect(schema.description).toContain("its column's width");
  });

  it('leaves out the alignment and the theme of teasers, with a note', () => {
    const schema = enhanceInnerBlockSchema(
      createEditor(),
      [0, 0, 0],
      teaserSchema() as any,
      'teaser',
    );
    expect(schema.fieldsets[0].fields).toEqual(['href']);
    expect(schema.description).toContain('its image above its text');
  });

  it('keeps the settings of an image outside a grid', () => {
    expect(
      enhanceInnerBlockSchema(
        createEditor(),
        [1],
        imageSchema() as any,
        'image',
      ).fieldsets[0].fields,
    ).toHaveLength(5);
  });

  it('lets a project replace the rule of a block type', () => {
    const editor = createEditor({
      blocksConfig: { image: { schemaEnhancer: (schema: any) => schema } },
    });
    expect(
      enhanceInnerBlockSchema(editor, [0, 0, 0], imageSchema() as any, 'image')
        .fieldsets[0].fields,
    ).toHaveLength(5);
  });
});

function Probe() {
  const container = useBlockContainer();
  return (
    <span>
      {container
        ? `${container.type} ${container.index + 1}/${container.count} ${container.size}/${container.totalSize} ${String(container.data.gap)}`
        : 'none'}
    </span>
  );
}

describe('the container context of a column', () => {
  it('tells a block its column, weight and the grid data', () => {
    render(
      <GridRenderProvider value={grid as any}>
        <GridColumnContext column={grid.children[0] as any}>
          <Probe />
        </GridColumnContext>
      </GridRenderProvider>,
    );
    expect(screen.getByText('grid 1/2 2/3 m')).toBeTruthy();
  });

  it('is empty outside a grid', () => {
    render(<Probe />);
    expect(screen.getByText('none')).toBeTruthy();
  });
});
