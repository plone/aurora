import { Fragment } from 'react';
import { Link } from '@plone/quanta';
import { useTranslate } from '../../../provider/ControlPanelsProvider';
import type { Message } from '../../../provider/messages';
import type { GroupRef } from '../../types';

/** Never in a translation, nor in a group's title. */
const SLOT = '\u2063';

/** A message with `{{groups}}`, where each group is a link to its sheet. */
export function GroupLinks({
  message,
  values,
  groups,
  hrefOf,
}: {
  message: Message;
  values?: Record<string, string | number>;
  groups: readonly GroupRef[];
  /** Left out where a link would leave something half done. */
  hrefOf?: (id: string) => string;
}) {
  const t = useTranslate();
  const [before, after = ''] = t(message, { ...values, groups: SLOT }).split(
    SLOT,
  );
  return (
    <>
      {before}
      {groups.map(({ id, title }, position) => (
        <Fragment key={id}>
          {position > 0 && ', '}
          {hrefOf ? <Link href={hrefOf(id)}>{title}</Link> : title}
        </Fragment>
      ))}
      {after}
    </>
  );
}
