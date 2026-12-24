import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { RichTextWidget, type RichTextValue } from './RichTextWidget';

const html = (data: string): RichTextValue => ({
  data,
  'content-type': 'text/html',
  encoding: 'utf8',
});

const meta = {
  title: 'CMSUI/Widgets/RichTextWidget',
  component: RichTextWidget,
  args: {
    name: 'text',
    label: 'Text',
    description: 'The text of the page.',
    value: null,
    onChange: () => {},
  },
} satisfies Meta<typeof RichTextWidget>;

export default meta;

type Story = StoryObj<typeof meta>;

function RichTextWidgetStory(
  args: React.ComponentProps<typeof RichTextWidget>,
) {
  const [value, setValue] = useState(args.value ?? null);
  return (
    <div className="flex flex-col gap-4">
      <RichTextWidget {...args} value={value} onChange={setValue} />
      <pre className="text-xs whitespace-pre-wrap">{value?.data ?? ''}</pre>
    </div>
  );
}

export const Default: Story = {
  render: (args) => <RichTextWidgetStory {...args} />,
};

/** Text with every format the editor has. */
export const WithText: Story = {
  args: {
    value: html(
      '<h2>A heading</h2><p>Some <strong>bold</strong> and <em>italic</em> text, with <a href="https://plone.org">a link</a>.</p><ul><li>One<ol><li>Nested</li></ol></li><li>Two</li></ul>',
    ),
  },
  render: (args) => <RichTextWidgetStory {...args} />,
};

/** HTML with elements the editor cannot represent: the widget warns. */
export const WithUnsupportedHtml: Story = {
  args: {
    value: html(
      '<p>Before the table.</p><table><tr><td>A cell</td></tr></table><p><img src="image.png" alt="">After the image.</p>',
    ),
  },
  render: (args) => <RichTextWidgetStory {...args} />,
};

export const Invalid: Story = {
  args: {
    required: true,
    invalid: true,
    errorMessage: 'Required input is missing.',
  },
  render: (args) => <RichTextWidgetStory {...args} />,
};
