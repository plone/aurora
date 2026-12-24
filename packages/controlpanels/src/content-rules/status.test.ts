import { ruleStatus } from './status';

const place = { path: '/news', title: 'News', subfolders: true };
const on = { enabled: true, isAssigned: true, actions: [{}] };

describe('ruleStatus', () => {
  it.each([
    ['off', { ...on, enabled: false }, undefined],
    ['noPlace', { ...on, isAssigned: false }, undefined],
    ['noActions', { ...on, actions: [] }, undefined],
    ['paused', on, [{ ...place, enabled: false }]],
    ['running', on, [{ ...place, enabled: true }]],
    // Before the details load, only what is known counts.
    ['running', { enabled: true, isAssigned: true }, undefined],
  ])('is %s', (status, rule, assignments) => {
    expect(ruleStatus(rule, assignments)).toBe(status);
  });
});
