import { useId, useMemo, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Badge,
  Label,
  Select,
  SelectItem,
  ToggleButton,
  ToggleButtonGroup,
} from '@plone/quanta';
import { ReviewIcon } from '@plone/icons';
import config from '@plone/registry';
import type { Content } from '@plone/types';
import type { EditorBreadcrumb } from '../ContentForm/EditorBreadcrumbs';
import {
  diffValues,
  hasChanges,
  PlateDiff,
  type DiffPart,
} from '@plone/plate/components/diff';
import somersaultRendererConfig from '@plone/plate/config/presets/somersault-renderer';
import {
  compareFields,
  describeChanges,
  documentOf,
  type Change,
  type CompareOptions,
  type VersionSchema,
} from './compareVersions';
import { actorName, type VersionEntry } from './history';
import { HistoryHeader } from './HistoryHeader';
import { useFormatDate } from './useFormatDate';

export type DiffView = 'split' | 'unified';

export interface ReviewChangesProps {
  title: string;
  /** The versions of the content, the newest first. */
  versions: VersionEntry[];
  /** The two versions compared. Not set without two versions. */
  comparison?: {
    base: number;
    compare: number;
    baseContent: Content;
    compareContent: Content;
  };
  schema: VersionSchema;
  view: DiffView;
  breadcrumbs?: EditorBreadcrumb[];
  onCompare: (base: number, compare: number) => void;
  onViewChange: (view: DiffView) => void;
}

const BADGES = {
  added: 'success',
  removed: 'danger',
  changed: 'primary',
} as const;

/** The text of a change, with what was removed and what was added marked. */
function DiffText({ parts }: { parts: DiffPart[] }) {
  const { t } = useTranslation();
  return (
    <p className="text-sm leading-6 wrap-anywhere whitespace-pre-wrap text-quanta-space">
      {parts.map(({ value, added, removed }, index) => {
        if (!added && !removed) return <span key={index}>{value}</span>;
        const Tag = added ? 'ins' : 'del';
        return (
          <Tag
            key={index}
            className={`
              rounded-sm box-decoration-clone px-0.5
              ${
                added
                  ? 'bg-quanta-mint text-quanta-turtle no-underline'
                  : `bg-quanta-flamingo text-quanta-wine line-through`
              }
            `}
          >
            <span className="sr-only">
              {t(
                added ? 'cmsui.history.diff.ins' : 'cmsui.history.diff.del',
              )}{' '}
            </span>
            {value}
          </Tag>
        );
      })}
    </p>
  );
}

function SplitText({ parts }: { parts: DiffPart[] }) {
  const { t } = useTranslation();
  const sides = [
    {
      label: t('cmsui.history.diff.base'),
      parts: parts.filter((p) => !p.added),
    },
    {
      label: t('cmsui.history.diff.compare'),
      parts: parts.filter((p) => !p.removed),
    },
  ];
  return (
    <div
      className={`
        grid gap-4
        md:grid-cols-2 md:gap-6
      `}
    >
      {sides.map((side) => (
        <div key={side.label} className="flex min-w-0 flex-col gap-1">
          <span className="text-xs text-quanta-pigeon">{side.label}</span>
          {side.parts.length > 0 ? (
            <DiffText parts={side.parts} />
          ) : (
            <span className="text-sm leading-6 text-quanta-iron">
              {t('cmsui.history.diff.noValue')}
            </span>
          )}
        </div>
      ))}
    </div>
  );
}

function ChangeItem({ change, view }: { change: Change; view: DiffView }) {
  const { t } = useTranslation();
  const { parts } = change;
  return (
    <li className="flex flex-col gap-3 border-b border-quanta-smoke py-4">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="text-sm font-semibold text-quanta-denim">
          {change.label}
        </h3>
        <Badge color={BADGES[change.kind]}>
          {t(`cmsui.history.diff.${change.kind}`)}
        </Badge>
      </div>
      {parts === undefined ? (
        <p className="text-sm text-quanta-iron">
          {t('cmsui.history.diff.onlyFormat')}
        </p>
      ) : parts.length === 0 ? null : view === 'split' ? (
        <SplitText parts={parts} />
      ) : (
        <DiffText parts={parts} />
      )}
    </li>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="flex flex-col">
      <h2
        id={id}
        className={`
          border-b border-quanta-silver pb-2 text-[15px] leading-[22px] font-semibold
          text-quanta-denim
        `}
      >
        {title}
      </h2>
      {children}
    </section>
  );
}

function EmptyState({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div
      className={`
        flex flex-col items-center gap-1 rounded-lg border border-quanta-silver px-6 py-12
        text-center
      `}
    >
      <ReviewIcon aria-hidden className="mb-2 size-8 text-quanta-pigeon" />
      <p className="text-[15px] leading-[22px] font-semibold text-quanta-denim">
        {title}
      </p>
      <p className="text-sm text-quanta-iron">{description}</p>
    </div>
  );
}

/** What changed between two versions of a content: its fields and its page. */
export function ReviewChanges({
  title,
  versions,
  comparison,
  schema,
  view,
  breadcrumbs,
  onCompare,
  onViewChange,
}: ReviewChangesProps) {
  const { t } = useTranslation();
  const formatDate = useFormatDate();
  const viewLabelId = useId();

  const options = useMemo(
    (): CompareOptions => ({
      schema,
      blocksConfig: (config.blocks?.blocksConfig ??
        {}) as CompareOptions['blocksConfig'],
      formatDate,
      t: (key, args) => t(key, args ?? {}) as string,
    }),
    [schema, formatDate, t],
  );
  const fields = useMemo(
    () =>
      comparison
        ? compareFields(
            comparison.baseContent,
            comparison.compareContent,
            options,
          )
        : [],
    [comparison, options],
  );
  const page = useMemo(
    () =>
      comparison
        ? diffValues(
            documentOf(comparison.baseContent),
            documentOf(comparison.compareContent),
            somersaultRendererConfig,
          )
        : [],
    [comparison],
  );
  const describe = useMemo(() => describeChanges(options), [options]);

  const items = versions.map((entry, index) => ({
    id: entry.version,
    label: t(
      index === 0
        ? 'cmsui.history.diff.currentVersion'
        : 'cmsui.history.diff.version',
      {
        version: entry.version,
        time: formatDate(entry.time),
        user: actorName(entry),
        interpolation: { escapeValue: false },
      },
    ),
  }));

  const versionSelect = (
    label: string,
    value: number,
    onChange: (version: number) => void,
  ) => (
    <Select
      label={label}
      items={items}
      value={value}
      onChange={(key) => {
        if (key !== null) onChange(Number(key));
      }}
      className="min-w-0"
    >
      {(item: (typeof items)[number]) => (
        <SelectItem id={item.id} textValue={item.label}>
          {item.label}
        </SelectItem>
      )}
    </Select>
  );

  const pageCount = page.filter(hasChanges).length;
  const count = fields.length + pageCount;

  return (
    <div className="review-changes flex flex-col gap-8">
      <HistoryHeader
        title={t('cmsui.history.diff.heading', {
          title,
          interpolation: { escapeValue: false },
        })}
        description={t('cmsui.history.diff.description')}
        breadcrumbs={breadcrumbs}
      />
      {!comparison ? (
        <EmptyState
          title={t('cmsui.history.diff.oneVersion')}
          description={t('cmsui.history.diff.oneVersionDescription')}
        />
      ) : (
        <>
          <div
            className={`
              grid items-end gap-4
              md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]
            `}
          >
            {versionSelect(
              t('cmsui.history.diff.base'),
              comparison.base,
              (base) => onCompare(base, comparison.compare),
            )}
            {versionSelect(
              t('cmsui.history.diff.compare'),
              comparison.compare,
              (compare) => onCompare(comparison.base, compare),
            )}
            <div className="flex flex-col items-start gap-1">
              <Label id={viewLabelId} elementType="span">
                {t('cmsui.history.diff.display')}
              </Label>
              <ToggleButtonGroup
                aria-labelledby={viewLabelId}
                selectionMode="single"
                disallowEmptySelection
                selectedKeys={[view]}
                onSelectionChange={(keys) => {
                  const [key] = [...keys];
                  if (key) onViewChange(key as DiffView);
                }}
                className="min-h-12"
              >
                <ToggleButton id="unified">
                  {t('cmsui.history.diff.unified')}
                </ToggleButton>
                <ToggleButton id="split">
                  {t('cmsui.history.diff.split')}
                </ToggleButton>
              </ToggleButtonGroup>
            </div>
          </div>
          {/* Stays on the page, so that screen readers hear it change. */}
          <p role="status" className="-mt-4 text-sm text-quanta-iron">
            {t('cmsui.history.diff.count', { count })}
          </p>
          {count === 0 ? (
            <EmptyState
              title={t('cmsui.history.diff.same')}
              description={t('cmsui.history.diff.sameDescription')}
            />
          ) : (
            <>
              {fields.length > 0 && (
                <Section title={t('cmsui.history.diff.fields')}>
                  <ul className="m-0 flex list-none flex-col p-0">
                    {fields.map((change) => (
                      <ChangeItem
                        key={change.key}
                        change={change}
                        view={view}
                      />
                    ))}
                  </ul>
                </Section>
              )}
              {pageCount > 0 && (
                <Section title={t('cmsui.history.diff.content')}>
                  <div className="pt-4">
                    <PlateDiff
                      // The renderer only reads its value once.
                      key={`${comparison.base}-${comparison.compare}`}
                      value={page}
                      editorConfig={somersaultRendererConfig}
                      view={view}
                      describe={describe}
                      sideLabels={{
                        base: t('cmsui.history.diff.base'),
                        compare: t('cmsui.history.diff.compare'),
                      }}
                      emptyLabel={t('cmsui.history.diff.notInVersion')}
                    />
                  </div>
                </Section>
              )}
            </>
          )}
        </>
      )}
    </div>
  );
}

export default ReviewChanges;
