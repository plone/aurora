import type { Meta, StoryObj } from '@storybook/react-vite';
import { action } from 'storybook/actions';
import { fireEvent, waitFor } from 'storybook/test';
import { mockData } from '../../mock/fixtures';
import { settings } from '../../mock/fixtures/settings';
import { withUsersGroupsMockDriver } from '../../stories/decorators';
import { CsvImportDialog } from './CsvImportDialog';

const FILE = `id,username,fullname,email,roles,groups,shoe size
tina,tina,Tina Moser,tina@example.com,"Contributor, Member","AuthenticatedUsers, Newsroom",38
udo,udo,Udo Lang,udo@example.com,"Chief, Member",Nowhere,44
anna,anna,Anna Rossi,anna@example.com,Member,,
vera,vera,Vera Conti,,Member,,
wim,wim,Wim Bakker,wim@example.com,Member,Editors,
`;

const meta = {
  title: 'Control panels/Users and groups/Import users',
  component: CsvImportDialog,
  decorators: [withUsersGroupsMockDriver],
  args: {
    isOpen: true,
    viewer: { id: 'admin', roles: ['Manager'], groups: [] },
    settings,
    roles: mockData.roles,
    onClose: action('close'),
    onImported: action('imported'),
    onShowUsers: action('showUsers'),
  },
} satisfies Meta<typeof CsvImportDialog>;

export default meta;
type Story = StoryObj<typeof meta>;

const find = <T,>(query: () => T | null | undefined) =>
  waitFor(
    () => {
      const found = query();
      if (!found) throw new Error('Not there yet');
      return found;
    },
    { timeout: 5000 },
  );

const choose = async (text: string) => {
  const input = await find(() =>
    document.querySelector<HTMLInputElement>('input[type="file"]'),
  );
  const files = new DataTransfer();
  files.items.add(new File([text], 'users.csv', { type: 'text/csv' }));
  input.files = files.files;
  await fireEvent.change(input);
};

const importRows = async () => {
  const button = await find(() =>
    [...document.querySelectorAll('button')].find((item) =>
      /^Create [1-9]/.test(item.textContent ?? ''),
    ),
  );
  await fireEvent.click(button);
};

/** What the file needs, with a template to start from. */
export const ChooseFile: Story = {};

/** Each row with what would be left out of it, and why. */
export const Preview: Story = { play: () => choose(FILE) };

/** A Site Administrator can only give new users the roles they have. */
export const PreviewAsSiteAdministrator: Story = {
  args: { viewer: { id: 'sara', roles: ['Site Administrator'], groups: [] } },
  play: () => choose(FILE),
};

/** A long file shows its first rows, the ones with problems before. */
export const PreviewManyRows: Story = {
  play: () =>
    choose(
      `username,email\n${Array.from(
        { length: 400 },
        (_, i) => `user${i},${i % 90 ? `user${i}@example.com` : ''}\n`,
      ).join('')}`,
    ),
};

/** The file lacks a column. */
export const WrongFile: Story = { play: () => choose('name\nTina\n') };

/** Plone couldn't create one user, nor add another one to a group. */
export const PartialFailure: Story = {
  parameters: {
    driver: {
      override: {
        importUsersCsv: async () => ({
          rows: [
            { line: 2, userId: 'tina' },
            {
              line: 3,
              error:
                'The login name you selected is already in use or is not valid. Please choose another.',
            },
            { line: 4, userId: 'wim' },
          ],
          validationErrors: [],
          groups: {
            succeeded: ['Newsroom'],
            failed: [{ id: 'Editors', status: 500, details: '' }],
            skipped: [],
          },
        }),
      },
    },
  },
  play: async () => {
    await choose(FILE);
    await importRows();
  },
};

/** Plone refused the whole file: it can be tried again. */
export const Refused: Story = {
  parameters: {
    driver: {
      override: {
        importUsersCsv: () =>
          Promise.reject(
            Object.assign(new Error('Too many roles specified.'), {
              status: 401,
            }),
          ),
      },
    },
  },
  play: async () => {
    await choose(FILE);
    await importRows();
  },
};

/** The preview on a small screen. */
export const Mobile: Story = {
  play: () => choose(FILE),
  globals: { viewport: { value: 'mobile1' } },
};
