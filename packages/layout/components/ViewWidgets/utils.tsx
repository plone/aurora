/**
 * Helpers shared by the view widgets, which show the value of a field,
 * read-only, in the default view of a content without blocks.
 */
import config from '@plone/registry';
import { useSyncExternalStore, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { ViewWidgetProps } from '../../helpers/viewWidgets';

/** A vocabulary term, or a plain value. */
export type Term = { title?: string; token?: string } | string;

/** A file or image field's value. */
export interface NamedFile {
  download?: string;
  filename?: string;
  size?: number;
  'content-type'?: string;
}

/** A relation field's value: the summary of the related item. */
export interface RelationValue {
  '@id'?: string;
  '@type'?: string;
  title?: string;
  token?: string;
  description?: string;
  review_state?: string;
}

/** The text of a vocabulary term, or of a plain value. */
export const termText = (item: unknown): string => {
  if (item && typeof item === 'object') {
    const term = item as { title?: unknown; token?: unknown };
    return String(term.title || term.token || '');
  }
  return item == null ? '' : String(item);
};

/** The text, or what the widget's `children` function renders of it. */
export const renderText = (
  children: ViewWidgetProps['children'],
  text: unknown,
): ReactNode => (children ? children(text) : (text as ReactNode));

/** A link, with the app's `Link` component. */
export function WidgetLink(props: {
  href: string;
  className?: string;
  title?: string;
  /**
   * Downloads the target, with this file name. Without it, React Aria's Link
   * opens a same-origin URL in the app, through the router.
   */
  download?: string | boolean;
  children: ReactNode;
  [key: `data-${string}`]: string | number;
}) {
  const { title, children, ...linkProps } = props;
  const Component = config.getComponent('Link').component!;
  // React Aria's Link drops the `title`: it goes on the link's text instead.
  return (
    <Component {...linkProps}>
      {title ? <span title={title}>{children}</span> : children}
    </Component>
  );
}

const subscribe = () => () => {};

/**
 * Whether the page is hydrated: `false` on the server and while React
 * hydrates the server's markup, `true` in the browser after that.
 */
export function useHydrated() {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}

/** A date without a time, such as the value of a `Date` field. */
const DAY = /^\d{4}-\d{2}-\d{2}$/;

/**
 * A date, or a date and a time, in the language of the page, as a `time`
 * element.
 *
 * The server can't know the visitor's time zone, so the server and the
 * hydration render a time in UTC, marked as such, and the markup is the same
 * on both sides. After hydration, the browser shows it in the visitor's time
 * zone, with the UTC value as the tooltip. A day, without a time, is the same
 * day everywhere: it is shown as it is.
 */
export function FormattedDate({
  value,
  withTime,
  className,
  children,
}: {
  value?: string | null;
  /** Whether to show the time of the value too. */
  withTime: boolean;
  className?: string;
  children?: ViewWidgetProps['children'];
}) {
  const { i18n } = useTranslation();
  const hydrated = useHydrated();
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return <span className={className}>{renderText(children, value)}</span>;
  }

  const day = DAY.test(value);
  const format = (time: boolean, timeZone?: string) =>
    new Intl.DateTimeFormat(i18n.language || undefined, {
      dateStyle: 'medium',
      ...(time ? { timeStyle: 'short' } : {}),
      ...(timeZone ? { timeZone } : {}),
    }).format(date);
  const showTime = withTime && !day;
  // `timeZoneName` can't be combined with `dateStyle`: the zone is appended.
  const utc = day ? format(false, 'UTC') : `${format(showTime, 'UTC')} UTC`;
  const local = hydrated && !day;

  return (
    <time
      className={className}
      dateTime={value}
      title={local ? `${format(true, 'UTC')} UTC` : undefined}
    >
      {renderText(children, local ? format(showTime) : utc)}
    </time>
  );
}
