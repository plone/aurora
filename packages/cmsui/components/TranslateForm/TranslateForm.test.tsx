import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import TranslateForm from './TranslateForm';

const contentForm = vi.hoisted(() => ({ props: undefined as any }));

// Renders the aside panels and the badge, to check their content.
vi.mock('../ContentForm/ContentForm', () => ({
  default: (props: any) => {
    contentForm.props = props;
    const panels = props.asidePanels as Record<string, ReactNode>;
    return (
      <>
        <div data-testid="header">{panels.header}</div>
        <div data-testid="blocks">{panels.blocks}</div>
        <div data-testid="content">{panels.content}</div>
        <div data-testid="badge">{props.badge}</div>
      </>
    );
  },
}));

vi.mock('@plone/layout/blocks/RenderBlocks', () => ({
  default: () => <div data-testid="render-blocks" />,
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

const schema = {
  title: 'Page',
  fieldsets: [
    { id: 'default', title: 'Default', fields: ['title', 'description'] },
  ],
  properties: {
    title: { title: 'Title', type: 'string' },
    description: { title: 'Description', type: 'string' },
  },
  required: ['title'],
};

const source = {
  '@id': '/en/my-page',
  '@type': 'Document',
  title: 'My Page',
  description: 'A test page',
  language: { title: 'English', token: 'en' },
  blocks: {
    main: {
      '@type': 'plate',
      value: [{ type: 'p', children: [{ text: 'Hello world' }] }],
    },
  },
  blocks_layout: { items: [] },
} as any;

const initial = {
  '@type': 'Document',
  title: '',
  blocks: {},
  blocks_layout: { items: [] },
} as any;

function renderForm(overrides: Record<string, unknown> = {}) {
  return render(
    <TranslateForm
      source={source}
      schema={schema}
      initial={initial}
      targetLanguage="de"
      targetRoot="/de"
      breadcrumbs={{ root: '/de', items: [] }}
      {...overrides}
    />,
  );
}

describe('TranslateForm', () => {
  it('posts the initial values to the language root', () => {
    renderForm();

    const props = contentForm.props;
    expect(props.content).toBe(initial);
    expect(props.path).toBe('/de');
    expect(props.cancelHref).toBe('/en/my-page');
    expect(props.submitMethod).toBe('post');
    expect(props.breadcrumbs).toEqual([
      { '@id': '/de', title: 'cmsui.editor.home' },
      { '@id': '', title: 'cmsui.editor.newItem' },
    ]);
  });

  it('uses the text fields of the source as placeholders', () => {
    renderForm();

    expect(contentForm.props.fieldPlaceholders).toEqual({
      title: 'My Page',
      description: 'A test page',
    });
  });

  it('shows the source language, its blocks and its fields alongside', () => {
    renderForm();

    expect(screen.getByTestId('header').textContent).toContain('(en)');
    expect(screen.getByTestId('render-blocks')).toBeInTheDocument();
    expect(screen.getByTestId('content').textContent).toContain('A test page');
  });

  it('shows the title of a source without visible blocks', () => {
    renderForm({
      source: {
        ...source,
        blocks: {
          main: {
            '@type': 'plate',
            value: [{ type: 'p', children: [{ text: '' }] }],
          },
        },
      },
    });

    expect(screen.queryByTestId('render-blocks')).not.toBeInTheDocument();
    expect(screen.getByTestId('blocks').textContent).toContain('My Page');
  });
});
