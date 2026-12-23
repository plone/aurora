import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { VisuallyHidden } from 'react-aria';
import { LinkIcon } from '@plone/icons';
import { getContentIcon } from '@plone/helpers';
import {
  Cell,
  Column,
  Link,
  Row,
  Table,
  TableBody,
  TableHeader,
} from '@plone/quanta';
import type { GetRelationsResponse } from '@plone/types';
import EditorBreadcrumbs, {
  type EditorBreadcrumb,
} from '../ContentForm/EditorBreadcrumbs';

export type LinksToItemRelations = GetRelationsResponse['relations'];

type RelationSource = LinksToItemRelations[string]['items'][number]['source'];

export interface LinksToItemProps {
  title: string;
  relations: LinksToItemRelations;
  breadcrumbs?: EditorBreadcrumb[];
}

/** The relations with their own texts, in the order they are listed. */
const KNOWN_RELATIONS = ['isReferencing', 'relatedItems', 'preview_image_link'];

/** The same colors as in the Contents view. */
const STATE_COLORS: Record<string, string> = {
  private: 'bg-quanta-rose',
  published: 'bg-quanta-cobalt',
  intranet: 'bg-quanta-neon',
  draft: 'bg-[#f6a808]',
};

function relationOrder(relationship: string) {
  const index = KNOWN_RELATIONS.indexOf(relationship);
  return index === -1 ? KNOWN_RELATIONS.length : index;
}

/** The items of each relation, once each, without the empty relations. */
function groupSources(relations: LinksToItemRelations) {
  return Object.entries(relations)
    .map(([relationship, { items }]) => ({
      relationship,
      sources: [
        ...new Map(items.map(({ source }) => [source['@id'], source])).values(),
      ],
    }))
    .filter(({ sources }) => sources.length > 0)
    .sort(
      (a, b) =>
        relationOrder(a.relationship) - relationOrder(b.relationship) ||
        a.relationship.localeCompare(b.relationship),
    );
}

function ReviewState({ state }: { state: string | null }) {
  const { t } = useTranslation();

  // Items without a workflow, like files and images, show a dash, which
  // screen readers would read as "em dash".
  if (!state) {
    return (
      <>
        <span aria-hidden>—</span>
        <VisuallyHidden>{t('cmsui.linksToItem.noState')}</VisuallyHidden>
      </>
    );
  }

  return (
    <span className="flex items-baseline gap-2">
      <span
        aria-hidden
        className={`
          size-2 shrink-0 rounded-full
          ${STATE_COLORS[state] ?? 'bg-quanta-dolphin'}
        `}
      />
      <span className="min-w-0 wrap-break-word">
        {t(`cmsui.linksToItem.states.${state}`, { defaultValue: state })}
      </span>
    </span>
  );
}

function RelationSection({
  relationship,
  sources,
}: {
  relationship: string;
  sources: RelationSource[];
}) {
  const { t } = useTranslation();
  const headingId = useId();
  const descriptionId = useId();
  const key = KNOWN_RELATIONS.includes(relationship) ? relationship : 'other';

  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-3">
      <div className="flex flex-col gap-0.5">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <h2
            id={headingId}
            className="text-[15px] leading-[22px] font-semibold text-quanta-denim"
          >
            {t(`cmsui.linksToItem.relations.${key}.title`, { relationship })}
          </h2>
          <span
            className={`
              rounded-full bg-quanta-snow px-2.5 py-0.5 text-xs font-medium text-quanta-iron
              tabular-nums
            `}
          >
            {t('cmsui.linksToItem.count', { count: sources.length })}
          </span>
        </div>
        <p
          id={descriptionId}
          className="text-[13px] leading-[18px] text-quanta-iron"
        >
          {t(`cmsui.linksToItem.relations.${key}.description`)}
        </p>
      </div>
      <Table aria-labelledby={headingId} aria-describedby={descriptionId}>
        <TableHeader>
          <Column isRowHeader width="3fr" minWidth={148}>
            {t('cmsui.linksToItem.title')}
          </Column>
          <Column width="1fr" minWidth={104}>
            {t('cmsui.linksToItem.reviewState')}
          </Column>
          <Column width="1fr" minWidth={88}>
            {t('cmsui.linksToItem.type')}
          </Column>
        </TableHeader>
        <TableBody>
          {sources.map((source) => {
            const Icon = getContentIcon(source['@type']);
            return (
              <Row key={source['@id']} id={source['@id']}>
                <Cell textValue={source.title || source['@id']}>
                  <div className="flex items-start gap-2 py-2.5 whitespace-normal">
                    <span
                      aria-hidden
                      className={`
                        flex shrink-0
                        max-sm:hidden
                      `}
                    >
                      <Icon className="size-5 text-quanta-pigeon" />
                    </span>
                    <div className="flex min-w-0 flex-col gap-0.5">
                      <Link
                        href={source['@id']}
                        className="self-start wrap-anywhere"
                      >
                        {source.title || source['@id']}
                      </Link>
                      <span className="text-xs wrap-anywhere text-quanta-iron">
                        {source['@id']}
                      </span>
                    </div>
                  </div>
                </Cell>
                <Cell>
                  <div className="py-2.5 whitespace-normal">
                    <ReviewState state={source.review_state} />
                  </div>
                </Cell>
                <Cell>
                  <div className="py-2.5 wrap-break-word whitespace-normal">
                    {source.type_title || source['@type']}
                  </div>
                </Cell>
              </Row>
            );
          })}
        </TableBody>
      </Table>
    </section>
  );
}

/**
 * The content that links to an item, or references it in a relation field:
 * a section with a table for each kind of relation.
 */
export function LinksToItem({
  title,
  relations,
  breadcrumbs = [],
}: LinksToItemProps) {
  const { t } = useTranslation();
  const groups = groupSources(relations);

  return (
    <div className="links-to-item flex flex-col gap-8">
      <header className="flex flex-col gap-3">
        {breadcrumbs.length > 0 && <EditorBreadcrumbs items={breadcrumbs} />}
        <div className="flex flex-col gap-1">
          <h1
            className={`
              documentFirstHeading text-[28px] leading-[34px] font-bold wrap-break-word
              text-quanta-denim
            `}
          >
            {t('cmsui.linksToItem.heading', { title })}
          </h1>
          <p className="max-w-prose text-sm text-quanta-iron">
            {t('cmsui.linksToItem.description')}
          </p>
        </div>
      </header>
      {groups.length === 0 ? (
        <div
          className={`
            flex flex-col items-center gap-1 rounded-lg border border-quanta-silver px-6 py-12
            text-center
          `}
        >
          <LinkIcon aria-hidden className="mb-2 size-8 text-quanta-pigeon" />
          <p className="text-[15px] leading-[22px] font-semibold text-quanta-denim">
            {t('cmsui.linksToItem.empty')}
          </p>
          <p className="text-sm text-quanta-iron">
            {t('cmsui.linksToItem.emptyDescription')}
          </p>
        </div>
      ) : (
        groups.map((group) => (
          <RelationSection key={group.relationship} {...group} />
        ))
      )}
    </div>
  );
}

export default LinksToItem;
