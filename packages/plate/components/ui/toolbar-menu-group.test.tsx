import * as React from 'react';
import { describe, expect, it } from 'vitest';
import { act, render, screen, waitFor } from '@testing-library/react';

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from './dropdown-menu';
import { ToolbarMenuGroup } from './toolbar';

const Menu = ({ children }: { children: React.ReactNode }) => (
  <DropdownMenu open>
    <DropdownMenuTrigger>Open</DropdownMenuTrigger>
    <DropdownMenuContent>{children}</DropdownMenuContent>
  </DropdownMenu>
);

const groups = () =>
  [...document.querySelectorAll('[data-slot="dropdown-menu-radio-group"]')].map(
    (group) => group.getAttribute('data-has-items'),
  );

describe('ToolbarMenuGroup', () => {
  it('says which groups have items', () => {
    render(
      <Menu>
        <ToolbarMenuGroup label="First">
          <DropdownMenuItem>One</DropdownMenuItem>
        </ToolbarMenuGroup>
        <ToolbarMenuGroup label="Empty">{null}</ToolbarMenuGroup>
        <ToolbarMenuGroup label="Options">
          <div>
            <button role="option" aria-selected="false">
              Red
            </button>
          </div>
        </ToolbarMenuGroup>
      </Menu>,
    );
    expect(groups()).toEqual(['true', null, 'true']);
  });

  it('keeps the class names the separator and the group are shown by', () => {
    render(
      <Menu>
        <ToolbarMenuGroup label="First">
          <DropdownMenuItem>One</DropdownMenuItem>
        </ToolbarMenuGroup>
      </Menu>,
    );
    const group = document.querySelector(
      '[data-slot="dropdown-menu-radio-group"]',
    )!;
    expect(group).toHaveClass(
      'hidden',
      'peer/menu-group',
      'data-[has-items=true]:block',
    );
    expect(group.previousElementSibling).toHaveClass(
      'hidden',
      'peer-data-[has-items=true]/menu-group:block',
    );
  });

  it('gives the group to the ref of its caller too', () => {
    const ref = React.createRef<HTMLDivElement>();
    render(
      <Menu>
        <ToolbarMenuGroup label="First" ref={ref}>
          <DropdownMenuItem>One</DropdownMenuItem>
        </ToolbarMenuGroup>
      </Menu>,
    );
    expect(ref.current).toBe(
      document.querySelector('[data-slot="dropdown-menu-radio-group"]'),
    );
    expect(groups()).toEqual(['true']);
  });

  it('follows the items that its children add and remove later', async () => {
    let setShown: (shown: boolean) => void = () => {};
    // Renders on its own, without the group rendering again.
    const Late = () => {
      const [shown, set] = React.useState(false);
      setShown = set;
      return shown ? <DropdownMenuItem>Late</DropdownMenuItem> : null;
    };
    render(
      <Menu>
        <ToolbarMenuGroup label="Later">
          <Late />
        </ToolbarMenuGroup>
      </Menu>,
    );
    expect(groups()).toEqual([null]);

    act(() => setShown(true));
    expect(screen.getByRole('menuitem', { name: 'Late' })).toBeInTheDocument();
    await waitFor(() => expect(groups()).toEqual(['true']));

    act(() => setShown(false));
    await waitFor(() => expect(groups()).toEqual([null]));
  });
});
