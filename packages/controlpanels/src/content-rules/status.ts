import type { RuleAssignment, RuleSummary } from './types';

/**
 * Whether a rule runs, or why it doesn't:
 *
 * - `off`: it's turned off.
 * - `noPlace`: it's on, but assigned nowhere.
 * - `noActions`: it's on, but does nothing.
 * - `paused`: it's on, but not active in any of its places.
 * - `running`
 */
export type RuleStatus = 'off' | 'noPlace' | 'noActions' | 'paused' | 'running';

/**
 * A rule's status, from what is known so far: without `actions` (the list,
 * before the details load) or `assignments`, those checks are skipped.
 */
export function ruleStatus(
  rule: Pick<RuleSummary, 'enabled' | 'isAssigned'> & { actions?: unknown[] },
  assignments?: RuleAssignment[],
): RuleStatus {
  if (!rule.enabled) return 'off';
  if (!rule.isAssigned) return 'noPlace';
  if (rule.actions && rule.actions.length === 0) return 'noActions';
  if (assignments?.length && assignments.every((place) => !place.enabled)) {
    return 'paused';
  }
  return 'running';
}
