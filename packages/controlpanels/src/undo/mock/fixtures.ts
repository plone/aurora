import type { Transaction } from '../types';

/** A time as plone.restapi sends it: ISO, without an offset. */
export const toServerTime = (date: Date) => date.toISOString().slice(0, 19);

/** An id shaped like plone.restapi's: the tid in base64, time, description. */
export const transactionId = (tid: string, time: string, description: string) =>
  `${btoa(tid)}\n ${time} ${description}`.trim();

// The paths Zope notes for plone.rest services, as on a real site.
const REQUESTS = [
  '/Plone/POST_application_json_@login',
  '/Plone/news/PATCH_application_json_',
  '/Plone/events/POST_application_json_',
  '/Plone/about-us/PATCH_application_json_',
  '/Plone/contact/DELETE_application_json_',
];
const USERS = ['admin', 'editor', 'reviewer'];
// The oldest ones are Zope's own, from when it created the site.
const ZOPE = ['Added virtual_hosting', '', 'initial database creation'];
const COUNT = 45;
/** The path Zope notes for an undo through plone.restapi. */
export const UNDO_PATH = '/Plone/PATCH_application_json_@transactions';

/** 45 transactions, newest first: an undo among them, and Zope's last. */
export const mockTransactions: Transaction[] = Array.from(
  { length: COUNT },
  (_, index) => {
    const time = toServerTime(
      new Date(Date.UTC(2026, 11, 1, 18, 0) - index * 47 * 60_000),
    );
    const zopeIndex = index - (COUNT - ZOPE.length);
    const isUndo = index === 3;
    const path =
      zopeIndex >= 0
        ? ''
        : isUndo
          ? UNDO_PATH
          : REQUESTS[index % REQUESTS.length];
    const note =
      zopeIndex >= 0 ? ZOPE[zopeIndex] : isUndo ? `Undo ${REQUESTS[1]}` : '';
    return {
      id: transactionId(`tid-${index}`, time, `${path} ${note}`),
      path,
      note,
      user: zopeIndex >= 0 ? null : USERS[index % USERS.length],
      time,
      isUndo,
    };
  },
);
