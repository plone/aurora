import { describe, expect, it, vi } from 'vitest';
import { render } from '@testing-library/react';
import AddForm from './AddForm';

const contentForm = vi.hoisted(() => ({ props: undefined as any }));

vi.mock('../ContentForm/ContentForm', () => ({
  default: (props: any) => {
    contentForm.props = props;
    return null;
  },
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

const schema = {
  title: 'Page',
  fieldsets: [{ id: 'default', title: 'Default', fields: ['title'] }],
  properties: { title: { title: 'Title', type: 'string' } },
  required: ['title'],
};

describe('AddForm', () => {
  it('renders an empty item of the type, posted to the container', () => {
    const initialBlocks = [{ type: 'p', children: [{ text: '' }] }];
    render(
      <AddForm
        type="Document"
        schema={schema}
        path="/my-folder"
        breadcrumbs={{
          root: '/',
          items: [{ '@id': '/my-folder', title: 'My Folder' }],
        }}
        initialBlocks={initialBlocks as any}
      />,
    );

    const props = contentForm.props;
    expect(props.content).toEqual({
      '@type': 'Document',
      title: '',
      blocks: {},
      blocks_layout: { items: [] },
    });
    expect(props.path).toBe('/my-folder');
    expect(props.schema).toBe(schema);
    expect(props.submitMethod).toBe('post');
    expect(props.initialBlocks).toBe(initialBlocks);
  });

  it('starts the new item with the initial values, keeping its type', () => {
    render(
      <AddForm
        type="Document"
        schema={schema}
        path="/my-folder"
        initialValues={{
          '@type': 'Folder',
          title: 'Fetched title',
          description: 'Fetched summary',
        }}
      />,
    );

    expect(contentForm.props.content).toEqual({
      '@type': 'Document',
      title: 'Fetched title',
      description: 'Fetched summary',
      blocks: {},
      blocks_layout: { items: [] },
    });
    expect(contentForm.props.initialBlocks).toBeUndefined();
  });

  it('writes the initial title into the empty title node of the initial blocks', () => {
    render(
      <AddForm
        type="Document"
        schema={schema}
        path="/my-folder"
        initialBlocks={[
          { type: 'title', children: [{ text: '' }] },
          { type: 'p', children: [{ text: '' }] },
        ]}
        initialValues={{ title: 'Fetched title' }}
      />,
    );

    expect(contentForm.props.initialBlocks).toEqual([
      { type: 'title', children: [{ text: 'Fetched title' }] },
      { type: 'p', children: [{ text: '' }] },
    ]);
  });

  it('ends the container trail with the new item', () => {
    render(
      <AddForm
        type="Document"
        schema={schema}
        path="/my-folder"
        breadcrumbs={{
          root: '/',
          items: [{ '@id': '/my-folder', title: 'My Folder' }],
        }}
      />,
    );

    expect(contentForm.props.breadcrumbs).toEqual([
      { '@id': '/', title: 'cmsui.editor.home' },
      { '@id': '/my-folder', title: 'My Folder' },
      { '@id': '', title: 'cmsui.editor.newItem' },
    ]);
  });
});
