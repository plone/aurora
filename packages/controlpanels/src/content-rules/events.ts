import type { Message } from '../provider/messages';
import { messages } from './messages';
import type { RuleEvent } from './types';

export type EventGroup = 'content' | 'comments' | 'users' | 'other';

interface EventMetadata {
  group: EventGroup;
  label: Message;
  /** Plone offers it, but rules for it never run. */
  neverRuns?: boolean;
}

// By id, which is Plone's English name for the event. Add-ons can register
// more: those show the title the backend gives them.
const EVENTS: Record<string, EventMetadata> = {
  'Object added to this container': {
    group: 'content',
    label: messages.eventAdded,
  },
  'Object modified': { group: 'content', label: messages.eventModified },
  'Workflow state changed': {
    group: 'content',
    label: messages.eventWorkflow,
  },
  'Object copied': { group: 'content', label: messages.eventCopied },
  'Object removed from this container': {
    group: 'content',
    label: messages.eventRemoved,
  },
  'Comment added': { group: 'comments', label: messages.eventCommentAdded },
  'Comment removed': {
    group: 'comments',
    label: messages.eventCommentRemoved,
  },
  'Comment reply added': {
    group: 'comments',
    label: messages.eventReplyAdded,
  },
  'Comment reply removed': {
    group: 'comments',
    label: messages.eventReplyRemoved,
  },
  'User Created': { group: 'users', label: messages.eventUserCreated },
  'User Logged in': { group: 'users', label: messages.eventUserLoggedIn },
  'User Logged out': { group: 'users', label: messages.eventUserLoggedOut },
  // plone.app.contentrules registers no handler for it.
  'User Removed': {
    group: 'users',
    label: messages.eventUserRemoved,
    neverRuns: true,
  },
};

export const EVENT_GROUPS: Array<[EventGroup, Message]> = [
  ['content', messages.groupContent],
  ['comments', messages.groupComments],
  ['users', messages.groupUsers],
  ['other', messages.groupOther],
];

export function eventGroup(id: string): EventGroup {
  if (EVENTS[id]) return EVENTS[id].group;
  return /comment/i.test(id) ? 'comments' : 'other';
}

/** The event as a sentence, or `undefined` for the ones add-ons register. */
export const eventMessage = (id: string): Message | undefined =>
  EVENTS[id]?.label;

/** User events happen on the site itself, so only its own rules see them. */
export const isSiteEvent = (id: string): boolean => eventGroup(id) === 'users';

/** The events to offer for a new rule, by group, in reading order. */
export function selectableEvents(
  events: RuleEvent[],
): Array<{ group: EventGroup; title: Message; events: RuleEvent[] }> {
  const order = Object.keys(EVENTS);
  const position = (id: string) =>
    order.includes(id) ? order.indexOf(id) : order.length;
  const usable = events
    .filter((event) => !EVENTS[event.id]?.neverRuns)
    .sort((a, b) => position(a.id) - position(b.id));
  return EVENT_GROUPS.map(([group, title]) => ({
    group,
    title,
    events: usable.filter((event) => eventGroup(event.id) === group),
  })).filter((entry) => entry.events.length > 0);
}
