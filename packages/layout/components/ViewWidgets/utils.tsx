/**
 * Helpers shared by the view widgets, which show the value of a field,
 * read-only, in the default view of a content without blocks.
 */
import config from '@plone/registry';
import type { ReactNode } from 'react';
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

/** A date, or a date and a time, in the language of the page. */
export function useFormattedDate(
  value: string | null | undefined,
  withTime: boolean,
) {
  const { i18n } = useTranslation();
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  // A date without a time is a day, not midnight UTC: it must not move to
  // the day before west of Greenwich.
  const dayOnly = /^\d{4}-\d{2}-\d{2}$/.test(value);
  return new Intl.DateTimeFormat(i18n.language || undefined, {
    dateStyle: 'medium',
    ...(withTime && !dayOnly ? { timeStyle: 'short' } : {}),
    ...(dayOnly ? { timeZone: 'UTC' } : {}),
  }).format(date);
}
