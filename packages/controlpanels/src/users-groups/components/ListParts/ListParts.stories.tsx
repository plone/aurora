import type { Meta, StoryObj } from '@storybook/react-vite';
import { action } from 'storybook/actions';
import { Button, Menu, MenuTrigger, Select, SelectItem } from '@plone/quanta';
import { messages } from '../../messages';
import {
  Filters,
  LoadError,
  Loading,
  ReasonedMenuItem,
  SearchFirst,
} from './ListParts';
import { RequiredMark } from './RequiredMark';

const meta = {
  title: 'Control panels/Users and groups/List parts',
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const LoadingList: Story = {
  render: () => <Loading label={messages.usersLoading} />,
};

export const Failed: Story = {
  render: () => (
    <LoadError
      message={messages.usersLoadError}
      error={new Error('Failed to fetch')}
      onRetry={action('retry')}
    />
  ),
};

/** A site with many users lists nothing before a search. */
export const SearchBeforeListing: Story = {
  render: () => (
    <SearchFirst title="Search to list users" settingsHref="#settings">
      This site has many users, so they aren&apos;t listed until you search.
    </SearchFirst>
  ),
};

/** On a small screen the filters are behind a button. */
export const FiltersInSheet: Story = {
  render: () => (
    <Filters isNarrow count={1}>
      <Select label="Role" defaultValue="Editor">
        <SelectItem id="Editor">Editor</SelectItem>
        <SelectItem id="Reviewer">Reviewer</SelectItem>
      </Select>
    </Filters>
  ),
};

/** A disabled menu item says why. */
export const MenuWithReasons: Story = {
  render: () => (
    <MenuTrigger defaultOpen>
      <Button accent>Actions</Button>
      <Menu aria-label="Actions">
        <ReasonedMenuItem id="reset" label="Send password reset" />
        <ReasonedMenuItem
          id="delete"
          label="Delete…"
          reason="Only Managers can delete a Manager."
        />
      </Menu>
    </MenuTrigger>
  ),
};

/** What the dot next to a label means. */
export const Required: Story = { render: () => <RequiredMark /> };
