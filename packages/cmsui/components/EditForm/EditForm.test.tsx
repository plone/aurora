import { describe, expect, it, vi } from 'vitest';
import { render } from '@testing-library/react';
import EditForm from './EditForm';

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

const content = {
  '@id': '/my-folder/my-page',
  '@type': 'Document',
  title: 'My Page',
  '@components': {
    breadcrumbs: {
      root: '/',
      items: [
        { '@id': '/my-folder', title: 'My Folder' },
        { '@id': '/my-folder/my-page', title: 'My Page' },
      ],
    },
  },
} as any;

describe('EditForm', () => {
  it('renders the item, patched at its own path', () => {
    const initialBlocks = [{ type: 'p', children: [{ text: '' }] }];
    render(
      <EditForm
        content={content}
        schema={schema}
        initialBlocks={initialBlocks as any}
      />,
    );

    const props = contentForm.props;
    expect(props.content).toBe(content);
    expect(props.path).toBe('/my-folder/my-page');
    expect(props.schema).toBe(schema);
    expect(props.submitMethod).toBe('patch');
    expect(props.initialBlocks).toBe(initialBlocks);
  });

  it('shows the trail of the item, ending with the item', () => {
    render(<EditForm content={content} schema={schema} />);

    expect(contentForm.props.breadcrumbs).toEqual([
      { '@id': '/', title: 'cmsui.editor.home' },
      { '@id': '/my-folder', title: 'My Folder' },
      { '@id': '/my-folder/my-page', title: 'My Page' },
    ]);
  });
});
