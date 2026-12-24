import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import type { UserSchemaField } from '../../types';
import type { Values } from '../../userForm';
import { UserSchemaFields } from './UserSchemaFields';

const field = (
  name: string,
  type: string,
  extra: Partial<UserSchemaField> = {},
): UserSchemaField => ({
  name,
  title: name,
  type,
  required: false,
  schema: {},
  ...extra,
});

const meta = {
  title: 'Control panels/Users and groups/Profile fields',
  component: UserSchemaFields,
  args: {
    values: { Newsletter: true },
    onChange: () => {},
    fields: [
      field('Location', 'string', { required: true }),
      field('Home page', 'string', { widget: 'url' }),
      field('Biography', 'string', { widget: 'textarea' }),
      field('Office', 'string', {
        choices: [
          { value: 'bo', title: 'Bologna' },
          { value: 'bn', title: 'Bonn' },
        ],
      }),
      field('Extension', 'integer'),
      field('Newsletter', 'boolean'),
      field('Portrait', 'object', { factory: 'Image' }),
    ],
  },
  render: function Render(args) {
    const [values, setValues] = useState<Values>(args.values);
    return (
      <div className="flex max-w-md flex-col gap-4">
        <UserSchemaFields
          {...args}
          values={values}
          onChange={(name, value) =>
            setValues((current) => ({ ...current, [name]: value }))
          }
        />
      </div>
    );
  },
} satisfies Meta<typeof UserSchemaFields>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Every kind of field. The panel names the ones it can't edit. */
export const Default: Story = {};

/** A required field without its value. */
export const Missing: Story = { args: { missing: ['Location'] } };

export const Disabled: Story = { args: { isDisabled: true } };
