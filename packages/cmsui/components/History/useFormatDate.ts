import { useCallback } from 'react';
import { useIsSSR } from 'react-aria';
import { useTranslation } from 'react-i18next';

/**
 * Formats dates in the language of the page. The server doesn't know the time
 * zone of the visitor, so it renders UTC, and so does the first render in the
 * browser, for the hydration to match.
 */
export function useFormatDate() {
  const { i18n } = useTranslation();
  const isSSR = useIsSSR();
  return useCallback(
    (value: string, withTime = true) => {
      const date = new Date(value);
      if (Number.isNaN(date.getTime())) return value;
      // A day without a time is the same day everywhere.
      const isDay = /^\d{4}-\d{2}-\d{2}$/.test(value);
      return new Intl.DateTimeFormat(i18n.language, {
        dateStyle: 'medium',
        ...(withTime && !isDay && { timeStyle: 'short' }),
        ...((isSSR || isDay) && { timeZone: 'UTC' }),
      })
        .format(date)
        .replace(/\u202F/g, ' ');
    },
    [i18n.language, isSSR],
  );
}
