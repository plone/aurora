import { eventGroup, isSiteEvent, selectableEvents } from './events';

const event = (id: string) => ({ id, title: id });

describe('selectableEvents', () => {
  it('groups the events, in reading order', () => {
    expect(
      selectableEvents(
        [
          'User Logged in',
          'Comment added',
          'Form submitted',
          'Workflow state changed',
          'Object added to this container',
        ].map(event),
      ).map(({ group, events }) => [group, events.map(({ id }) => id)]),
    ).toEqual([
      ['content', ['Object added to this container', 'Workflow state changed']],
      ['comments', ['Comment added']],
      ['users', ['User Logged in']],
      ['other', ['Form submitted']],
    ]);
  });

  it("leaves out the event Plone offers but doesn't handle", () => {
    expect(selectableEvents([event('User Removed')])).toEqual([]);
  });
});

it('keeps user events to the whole site', () => {
  expect(isSiteEvent('User Created')).toBe(true);
  expect(isSiteEvent('Object modified')).toBe(false);
  expect(eventGroup('Comment published')).toBe('comments');
});
