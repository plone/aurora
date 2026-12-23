import * as React from 'react';

import type {
  ShortcutGroup,
  ShortcutRow,
} from '../editor/plugins/keyboard-shortcuts';
import { useTranslation } from '../editor/plugins/i18n';
import { ShortcutKeys } from './shortcut';

function RowKeys({ combos = [], typed }: ShortcutRow) {
  const { t } = useTranslation();

  if (typed) {
    return (
      <>
        <code className="rounded bg-muted px-1.5 py-0.5 text-xs">
          {typed.trimEnd()}
        </code>
        {typed.endsWith(' ') && (
          <span className="text-xs text-muted-foreground">
            {t('plate.shortcuts.space', { defaultValue: 'then space' })}
          </span>
        )}
      </>
    );
  }

  return combos.map((combo, index) => (
    <React.Fragment key={combo}>
      {index > 0 && (
        <span className="text-xs text-muted-foreground">
          {t('plate.shortcuts.or', { defaultValue: 'or' })}
        </span>
      )}
      <ShortcutKeys combo={combo} />
    </React.Fragment>
  ));
}

/** A titled group of shortcuts: what each one does, and its keys. */
export function ShortcutGroupList({
  group,
  heading: Heading = 'h3',
  className,
}: {
  group: ShortcutGroup;
  heading?: 'h3' | 'h4';
  className?: string;
}) {
  return (
    <section className={className}>
      <Heading className="mb-1 text-sm font-semibold">{group.label}</Heading>
      <dl>
        {group.rows.map((row) => (
          <div
            key={row.id}
            className={`
              flex min-h-9 items-center justify-between gap-4 border-b border-muted py-1 text-sm
            `}
          >
            <dt>{row.label}</dt>
            <dd className="flex flex-wrap items-center justify-end gap-1.5">
              <RowKeys {...row} />
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
