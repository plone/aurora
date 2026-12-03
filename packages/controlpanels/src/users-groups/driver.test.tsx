import { renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import {
  NO_CAPABILITIES,
  UsersGroupsDriverProvider,
  useUsersGroupsDriver,
  type UsersGroupsDriver,
} from './driver';

const driver = { capabilities: NO_CAPABILITIES } as UsersGroupsDriver;

describe('useUsersGroupsDriver', () => {
  it("returns the provider's driver", () => {
    const wrapper = ({ children }: { children: ReactNode }) => (
      <UsersGroupsDriverProvider driver={driver}>
        {children}
      </UsersGroupsDriverProvider>
    );
    const { result } = renderHook(() => useUsersGroupsDriver(), { wrapper });
    expect(result.current).toBe(driver);
  });

  it('throws outside a provider', () => {
    // React logs the error of a failing render.
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => renderHook(() => useUsersGroupsDriver())).toThrow(
      /UsersGroupsDriverProvider/,
    );
    error.mockRestore();
  });
});

describe('NO_CAPABILITIES', () => {
  it('has every capability off', () => {
    expect(Object.values(NO_CAPABILITIES).every((on) => on === false)).toBe(
      true,
    );
  });
});
