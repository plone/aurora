import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import config from '@plone/registry';
import installWidgets from '../../config/widgets';
import { RichTextWidget, type RichTextValue } from './RichTextWidget';

const html = (data: string): RichTextValue => ({
  data,
  'content-type': 'text/html',
  encoding: 'utf8',
});

describe('RichTextWidget', () => {
  it('is the widget of rich text fields', () => {
    installWidgets(config);

    expect(config.getWidget('richtext', 'widget')).toBe(RichTextWidget);
    expect(config.getWidget('Rich Text', 'factory')).toBe(RichTextWidget);
  });

  it('labels and describes the editor', async () => {
    render(
      <RichTextWidget
        name="text"
        label="Text"
        description="The text of the page."
        value={html('<p>Some text</p>')}
        onChange={vi.fn()}
      />,
    );

    const editor = await screen.findByRole('textbox', { name: 'Text' });
    expect(editor).toHaveAccessibleDescription('The text of the page.');
    expect(editor).toHaveTextContent('Some text');
  });

  it('has a toolbar with the text formats', async () => {
    render(
      <RichTextWidget
        name="text"
        label="Text"
        value={null}
        onChange={vi.fn()}
      />,
    );

    await screen.findByRole('textbox', { name: 'Text' });
    for (const name of [
      'Heading 2',
      'Heading 3',
      'Heading 4',
      'Bulleted list',
      'Numbered list',
    ]) {
      expect(screen.getByLabelText(name)).toBeInTheDocument();
    }
  });

  it('does not change the field when it loads', async () => {
    const onChange = vi.fn();
    render(
      <RichTextWidget
        name="text"
        label="Text"
        value={html(
          '<h2>Title</h2><ul><li>One<ol start="3"><li>Three</li></ol></li></ul><p><a href="/a">A</a></p>',
        )}
        onChange={onChange}
      />,
    );

    await screen.findByRole('textbox', { name: 'Text' });
    expect(onChange).not.toHaveBeenCalled();
  });

  it('warns about the formatting it does not support', async () => {
    render(
      <RichTextWidget
        name="text"
        label="Text"
        value={html('<table><tr><td>Cell</td></tr></table><p>Text</p>')}
        onChange={vi.fn()}
      />,
    );

    const editor = await screen.findByRole('textbox', { name: 'Text' });
    expect(editor).toHaveAccessibleDescription(
      /cmsui\.widgets\.richtext\.unsupported|<table>/,
    );
    expect(editor).toHaveTextContent('Cell');
  });

  it('shows no warning for text it supports', async () => {
    render(
      <RichTextWidget
        name="text"
        label="Text"
        value={html('<p><strong>Bold</strong> text</p>')}
        onChange={vi.fn()}
      />,
    );

    const editor = await screen.findByRole('textbox', { name: 'Text' });
    expect(editor).not.toHaveAccessibleDescription();
  });

  it('shows the error message', async () => {
    render(
      <RichTextWidget
        name="text"
        label="Text"
        value={null}
        onChange={vi.fn()}
        invalid
        errorMessage="Required input is missing."
      />,
    );

    const editor = await screen.findByRole('textbox', { name: 'Text' });
    expect(editor).toHaveAttribute('aria-invalid', 'true');
    expect(editor).toHaveAccessibleDescription('Required input is missing.');
  });
});
