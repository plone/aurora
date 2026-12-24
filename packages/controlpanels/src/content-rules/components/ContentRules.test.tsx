import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import type { ReactNode } from 'react';
import { ControlPanelsProvider } from '../../provider/ControlPanelsProvider';
import { ContentRulesDriverProvider } from '../driver';
import type { ContentRulesDriver } from '../driver';
import { createMockContentRulesDriver } from '../mock/createMockContentRulesDriver';
import { PlaceRulesPage } from './PlaceRulesPage';
import { RulePage } from './RulePage';
import { RulesList } from './RulesList';

function renderScreen(
  screenToRender: ReactNode,
  driver: ContentRulesDriver = createMockContentRulesDriver(),
) {
  const navigate = vi.fn();
  const notify = vi.fn();
  render(
    <ControlPanelsProvider navigate={navigate} notify={notify}>
      <ContentRulesDriverProvider driver={driver}>
        {screenToRender}
      </ContentRulesDriverProvider>
    </ControlPanelsProvider>,
  );
  return { driver, navigate, notify };
}

const button = (name: string) => screen.getByRole('button', { name });
const step = (name: string) => screen.getByRole('region', { name });

describe('RulesList', () => {
  const header = (name: string) =>
    screen.queryByRole('rowheader', { name: new RegExp(`^${name}`) });
  const loaded = () => screen.findByText(/^If Content type: News Item/);

  it('says what each rule does, and which ones cannot run', async () => {
    renderScreen(<RulesList />);
    await loaded();

    const row = header('Welcome new colleagues')!.closest(
      '[role="row"]',
    ) as HTMLElement;
    expect(row).toHaveAttribute(
      'data-href',
      '/controlpanel/content-rules/rule-3',
    );
    expect(within(row).getByText('A user logs in')).toBeInTheDocument();
    expect(within(row).getByText('No place')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('radio', { name: 'Need attention 1' }));
    expect(header('Welcome new colleagues')).toBeInTheDocument();
    expect(header('Keep a version')).toBeNull();
  });

  it('finds rules by what they do and where', async () => {
    renderScreen(<RulesList />);
    await loaded();
    const search = screen.getByRole('searchbox', { name: 'Filter rules' });

    fireEvent.change(search, { target: { value: 'press@example.com' } });
    expect(header('Tell the press team')).toBeInTheDocument();
    expect(header('Keep a version')).toBeNull();

    fireEvent.change(search, { target: { value: 'whole site' } });
    expect(header('Keep a version')).toBeInTheDocument();
  });

  it('turns a rule off in place, and back when that fails', async () => {
    const { driver, navigate, notify } = renderScreen(<RulesList />);
    const updateRule = vi.spyOn(driver, 'updateRule');
    await loaded();
    const toggle = screen.getByRole('switch', { name: /^Keep a version/ });

    updateRule.mockRejectedValueOnce(new Error('Forbidden'));
    fireEvent.click(toggle);
    await waitFor(() =>
      expect(notify).toHaveBeenCalledWith(
        expect.objectContaining({ description: 'Forbidden', variant: 'error' }),
      ),
    );
    expect(toggle).toBeChecked();

    fireEvent.click(toggle);
    await waitFor(() =>
      expect(updateRule).toHaveBeenLastCalledWith('rule-2', { enabled: false }),
    );
    expect(toggle).not.toBeChecked();
    expect(navigate).not.toHaveBeenCalled();
  });

  it('offers to try again when the rules cannot be loaded', async () => {
    const driver = createMockContentRulesDriver();
    const listRules = vi
      .spyOn(driver, 'listRules')
      .mockRejectedValueOnce(new Error('Unauthorized'));
    renderScreen(<RulesList />, driver);

    fireEvent.click(await screen.findByRole('button', { name: 'Try again' }));
    await loaded();
    expect(listRules).toHaveBeenCalledTimes(2);
  });

  it('has a switch for all rules only when the backend does', async () => {
    renderScreen(<RulesList />);
    await loaded();
    expect(
      screen.queryByRole('switch', { name: 'Run content rules on this site' }),
    ).toBeNull();
  });
});

describe('RulePage', () => {
  const loaded = () => screen.findByRole('link', { name: 'News' });

  it('keeps the focus on the action that moves', async () => {
    const { driver } = renderScreen(<RulePage id="rule-1" />);
    const moveElement = vi.spyOn(driver, 'moveElement');
    await loaded();

    fireEvent.click(button('Move Copy to folder up'));

    await waitFor(() =>
      expect(button('Move Copy to folder up')).toBeDisabled(),
    );
    expect(moveElement).toHaveBeenCalledWith('rule-1', 'action', 1, 'up');
    await waitFor(() =>
      expect(button('Move Copy to folder down')).toHaveFocus(),
    );
  });

  it('says that a rule paused in all its places does not run', async () => {
    renderScreen(<RulePage id="rule-1" />);
    await loaded();
    expect(screen.getByRole('status')).toHaveTextContent('Running');

    fireEvent.click(screen.getByRole('switch', { name: 'News: active here' }));

    await waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent('Paused'),
    );
  });

  it('only offers the whole site to a rule about users', async () => {
    const { driver } = renderScreen(<RulePage id="rule-3" />);
    const assignRule = vi.spyOn(driver, 'assignRule');

    fireEvent.click(
      await screen.findByRole('button', { name: 'Add the whole site' }),
    );

    expect(
      await screen.findByRole('link', { name: 'Whole site' }),
    ).toBeInTheDocument();
    expect(assignRule).toHaveBeenCalledWith('rule-3', '/');
    expect(screen.queryByLabelText('Add a place')).toBeNull();
    expect(within(step('Where')).queryByText('Include subfolders')).toBeNull();
  });

  it('asks before it deletes the rule, and goes back to the list', async () => {
    const { driver, navigate } = renderScreen(<RulePage id="rule-1" />);
    const deleteRule = vi.spyOn(driver, 'deleteRule');
    await loaded();

    fireEvent.click(button('Delete rule'));
    const dialog = await screen.findByRole('alertdialog');
    expect(deleteRule).not.toHaveBeenCalled();
    fireEvent.click(
      within(dialog).getByRole('button', { name: 'Delete rule' }),
    );

    await waitFor(() =>
      expect(navigate).toHaveBeenCalledWith('/controlpanel/content-rules'),
    );
    expect(deleteRule).toHaveBeenCalledWith('rule-1');
  });
});

describe('PlaceRulesPage', () => {
  it('tells the rules set here from the ones of the folders above', async () => {
    renderScreen(
      <PlaceRulesPage place={{ path: '/news/archive', title: 'Archive' }} />,
    );

    expect(await screen.findByText('No rules are set here.')).toBeVisible();
    expect(screen.getByRole('link', { name: 'From /news' })).toHaveAttribute(
      'href',
      '/news/rules',
    );
    expect(
      screen.getByRole('link', { name: 'From Whole site' }),
    ).toBeInTheDocument();
  });

  it('starts a new rule with this place', async () => {
    renderScreen(<PlaceRulesPage place={{ path: '/news', title: 'News' }} />);
    await screen.findByRole('link', { name: 'Tell the press team about news' });

    await act(async () => fireEvent.click(button('New rule here')));

    expect(await screen.findByRole('textbox', { name: /^Where/ })).toHaveValue(
      'News',
    );
  });
});
