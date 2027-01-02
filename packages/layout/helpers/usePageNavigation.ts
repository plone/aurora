import { useCallback } from 'react';
import { useLocation, useNavigate, useNavigation } from 'react-router';

/**
 * Goes to another address of the page, such as the one with a filter, without
 * loading the page again or moving it. `isLoading` is whether the page is on
 * its way to one.
 */
export function usePageNavigation(): {
  navigate: (href: string) => void;
  isLoading: boolean;
} {
  const routerNavigate = useNavigate();
  const navigation = useNavigation();
  const { pathname } = useLocation();
  const navigate = useCallback(
    (href: string) => {
      routerNavigate(href, { preventScrollReset: true });
    },
    [routerNavigate],
  );

  return {
    navigate,
    isLoading:
      navigation.state === 'loading' &&
      navigation.location.pathname === pathname,
  };
}
