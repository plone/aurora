// Moved to `src/shared/` (plone/aurora#479). Kept so deep imports through
// `@plone/controlpanels/src/*` keep working; import from the package root.
export { useDriverData } from '../shared/useDriverData';
export type { DriverData } from '../shared/useDriverData';
