import { useCallback } from 'react';
import { useDriverData } from '../shared/useDriverData';
import { useUsersGroupsDriver } from './driver';
import type { UsersGroupsSettings, Viewer } from './types';
import { loadViewer } from './viewer';

/** The viewer as they are now (see `loadViewer`), and how to read them again after a change. */
export function useViewer(
  viewer: Viewer,
  { manyUsers }: Pick<UsersGroupsSettings, 'manyUsers'>,
): [Viewer, () => Promise<void>] {
  const driver = useUsersGroupsDriver();
  const load = useCallback(
    () => loadViewer(driver, viewer, { manyUsers }),
    [driver, viewer, manyUsers],
  );
  const { data, reload } = useDriverData(load);
  return [data ?? viewer, reload];
}
