import type { Meta, StoryObj } from '@storybook/react-vite';
import { withContentRulesDriver } from '../stories/decorators';
import { PlaceRulesPage } from './PlaceRulesPage';
import { RulePage } from './RulePage';
import { RulesList } from './RulesList';

const meta = {
  title: 'Control panels/Content rules',
  decorators: [withContentRulesDriver],
  parameters: { layout: 'fullscreen' },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

/** Every rule, with the ones that can't run marked. */
export const List: Story = {
  render: () => <RulesList siteSetupHref="/controlpanel" />,
};

/** A site without rules. */
export const EmptyList: Story = {
  render: () => <RulesList />,
  parameters: { driver: { mock: { rules: [] } } },
};

/** A backend that can turn all rules off, which plone.restapi can't yet. */
export const ListWithSiteSwitch: Story = {
  render: () => <RulesList />,
  parameters: { driver: { mock: { capabilities: { siteSwitch: true } } } },
};

/** The rules can't be loaded. */
export const ListError: Story = {
  render: () => <RulesList />,
  parameters: {
    driver: {
      override: { listRules: () => Promise.reject(new Error('Unauthorized')) },
    },
  },
};

/** A rule that runs. Edit a condition or an action in the side sheet. */
export const RunningRule: Story = { render: () => <RulePage id="rule-1" /> };

/** A rule about users: it only runs on the whole site, and has no place. */
export const UserRule: Story = { render: () => <RulePage id="rule-3" /> };

/** A rule that is off, and has no actions. */
export const UnfinishedRule: Story = {
  render: () => <RulePage id="rule-4" />,
};

/** The rules of a folder, with one that reaches it from the whole site. */
export const PlaceRules: Story = {
  render: () => <PlaceRulesPage place={{ path: '/news', title: 'News' }} />,
};

/** A folder inside another one with rules. */
export const PlaceWithInheritedRules: Story = {
  render: () => (
    <PlaceRulesPage place={{ path: '/news/archive', title: 'Archive' }} />
  ),
};
