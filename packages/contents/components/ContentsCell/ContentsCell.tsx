import { type ComponentProps } from 'react';
import { useTranslation } from 'react-i18next';
import { useDateFormatter, VisuallyHidden } from 'react-aria';
import type { Brain } from '@plone/types';
import { Link, Button, MenuTrigger } from '@plone/quanta';
import { MoreoptionsIcon } from '@plone/icons';
import { ItemActionsPopover } from '../ItemActionsPopover/ItemActionsPopover';
import { ItemTypeIcon } from './ItemTypeIcon';
import ReviewState from '../ReviewState';
import { isDateSet, isExpired, isScheduled } from '../../helpers/dates';

interface Props {
  item: Brain;
  column: keyof Brain | '_actions';
  indexes: {
    order: string[];
    values: {
      [index: string]: {
        type: string;
        label: string;
        selected: boolean;
        sort_on?: string;
      };
    };
  };
  onMoveToTop: ComponentProps<typeof ItemActionsPopover>['onMoveToTop'];
  onMoveToBottom: ComponentProps<typeof ItemActionsPopover>['onMoveToBottom'];
  onCut: ComponentProps<typeof ItemActionsPopover>['onCut'];
  onCopy: ComponentProps<typeof ItemActionsPopover>['onCopy'];
  onDelete: ComponentProps<typeof ItemActionsPopover>['onDelete'];
}

export function ContentsCell({
  item,
  column,
  indexes,
  onMoveToTop,
  onMoveToBottom,
  onCut,
  onCopy,
  onDelete,
}: Props) {
  const { t } = useTranslation();
  const longFormatter = useDateFormatter({
    dateStyle: 'full',
    timeStyle: 'full',
  });
  const shortFormatter = useDateFormatter({
    dateStyle: 'short',
    timeStyle: 'short',
  });

  if (column === 'title') {
    return (
      <Link
        className={`
          title-link flex w-fit max-w-full items-center gap-3 text-sm font-medium
          text-quanta-sapphire no-underline
          hover:underline
        `}
        href={`${item.is_folderish ? '/@@contents' : ''}${item['@id']}`}
      >
        <ItemTypeIcon item={item} />
        <span className="truncate">
          {item.title}
          <VisuallyHidden>
            - {t('contents.item.type', { type: item['@type'] })}
          </VisuallyHidden>
        </span>
        {isExpired(item.ExpirationDate) && (
          <span className="expired text-xs text-quanta-candy">
            {t('contents.item.expired')}
          </span>
        )}
        {isScheduled(item.EffectiveDate) && (
          <span className="future text-xs text-quanta-pigeon">
            {t('contents.item.scheduled')}
          </span>
        )}
      </Link>
    );
  } else if (column === '_actions') {
    return (
      <MenuTrigger placement="bottom end">
        <Button
          variant="icon"
          className={`
            item-actions-trigger bg-transparent
            hover:bg-quanta-smoke
          `}
          aria-label={t('contents.item.more_options', { title: item.title })}
        >
          <MoreoptionsIcon />
        </Button>
        <ItemActionsPopover
          editLink={`/@@edit${item['@id']}`}
          viewLink={item['@id']}
          onMoveToBottom={onMoveToBottom}
          onMoveToTop={onMoveToTop}
          onCopy={onCopy}
          onCut={onCut}
          onDelete={onDelete}
        />
      </MenuTrigger>
    );
  } else {
    if (indexes.values[column].type === 'boolean') {
      return (
        <>
          {item[column]
            ? t('contents.indexes.boolean.yes')
            : t('contents.indexes.boolean.no')}
        </>
      );
    } else if (indexes.values[column].type === 'string') {
      if (column !== 'review_state') {
        return <>{item[column]}</>;
      } else {
        return (
          <ReviewState state={item[column]}>
            {item[column] ? (
              t('contents.indexes.review_state.' + item[column])
            ) : (
              // Items without a workflow, like files and images, show a
              // dash, which screen readers would read as "em dash".
              <>
                <span aria-hidden>
                  {t('contents.indexes.review_state.no_workflow_state')}
                </span>
                <VisuallyHidden>
                  {t('contents.indexes.review_state.no_workflow_state_label')}
                </VisuallyHidden>
              </>
            )}
          </ReviewState>
        );
      }
    } else if (indexes.values[column].type === 'date') {
      const dateString = item[column];
      if (isDateSet(dateString)) {
        const date = new Date(dateString);

        return (
          <time dateTime={dateString} title={longFormatter.format(date)}>
            {shortFormatter.format(date)}
          </time>
        );
      } else {
        return <>{t('contents.indexes.date.none')}</>;
      }
    } else if (indexes.values[column].type === 'array') {
      const value = item[column];
      return <>{Array.isArray(value) ? value.join(', ') : value}</>;
    } else {
      // TODO do we get here? needed for type checking?
      return null;
    }
  }
}
