import { useRouteLoaderData } from 'react-router';
import type { RootLoaderData } from '@plone/types';

/**
 * Whether the visitor is anonymous, from the root loader. Without root data
 * (outside the app's router) the visitor is taken as signed in, so links keep
 * their plain `@id`.
 */
export function useIsAnonymous(): boolean {
  const rootData = useRouteLoaderData<RootLoaderData>('root');
  return rootData?.isAuthenticated === false;
}
