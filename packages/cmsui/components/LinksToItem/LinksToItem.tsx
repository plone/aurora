import type { GetRelationsResponse } from '@plone/types';
import {
  Cell,
  Column,
  Link,
  Row,
  Table,
  TableBody,
  TableHeader,
} from '@plone/quanta';
import { useTranslation } from 'react-i18next';
import EditorBreadcrumbs, {
  type EditorBreadcrumb,
} from '../ContentForm/EditorBreadcrumbs';

export type LinksToItemRelations = GetRelationsResponse['relations'];

export interface LinksToItemProps {
  title: string;
  relations: LinksToItemRelations;
  breadcrumbs?: EditorBreadcrumb[];
}

const headerClassName = 'py-3';

const sectionHeaderClassName = `
  -m-2 flex min-h-11 items-center bg-quanta-snow px-2 py-3 text-sm font-semibold
  text-quanta-iron
`;

export function LinksToItem({
  title,
  relations,
  breadcrumbs = [],
}: LinksToItemProps) {
  const { t } = useTranslation();
  const groups = Object.entries(relations)
    .filter(([, group]) => group.items.length > 0)
    .sort(([a], [b]) => a.localeCompare(b));

  const groupTitle = (relationship: string) => {
    switch (relationship) {
      case 'isReferencing':
        return t('cmsui.linksToItem.isReferencing');
      case 'relatedItems':
        return t('cmsui.linksToItem.relatedItems');
      default:
        return t('cmsui.linksToItem.relationship', { relationship });
    }
  };

  return (
    <div className="links-to-item">
      {breadcrumbs.length > 0 && (
        <div className="mb-4">
          <EditorBreadcrumbs items={breadcrumbs} />
        </div>
      )}
      <div
        className={`overflow-hidden rounded-lg border border-quanta-silver bg-quanta-air shadow-md`}
      >
        <header className="border-b border-b-quanta-silver px-6 py-4">
          <h1 className="documentFirstHeading text-2xl font-bold">
            {t('cmsui.linksToItem.heading', { title })}
          </h1>
        </header>
        <div>
          {groups.length === 0 ? (
            <p className="px-6 py-4 text-quanta-pigeon">
              {t('cmsui.linksToItem.empty')}
            </p>
          ) : (
            <Table
              aria-label={t('cmsui.linksToItem.heading', { title })}
              className="max-h-none rounded-none border-0"
            >
              <TableHeader className="rounded-t-none bg-quanta-snow">
                <Column
                  isRowHeader
                  width="3fr"
                  minWidth={240}
                  className={headerClassName}
                >
                  {groupTitle(groups[0][0])}
                </Column>
                <Column width="1fr" minWidth={120} className={headerClassName}>
                  {t('cmsui.linksToItem.reviewState')}
                </Column>
                <Column width="1fr" minWidth={120} className={headerClassName}>
                  {t('cmsui.linksToItem.type')}
                </Column>
              </TableHeader>
              <TableBody>
                {groups.flatMap(([relationship, group], index) => [
                  ...(index > 0
                    ? [
                        <Row
                          key={`section-${relationship}`}
                          id={`section-${relationship}`}
                        >
                          <Cell textValue={groupTitle(relationship)}>
                            <div className={sectionHeaderClassName}>
                              {groupTitle(relationship)}
                            </div>
                          </Cell>
                          <Cell>
                            <div className={sectionHeaderClassName}>
                              {t('cmsui.linksToItem.reviewState')}
                            </div>
                          </Cell>
                          <Cell>
                            <div className={sectionHeaderClassName}>
                              {t('cmsui.linksToItem.type')}
                            </div>
                          </Cell>
                        </Row>,
                      ]
                    : []),
                  ...group.items.map(({ source, target }) => (
                    <Row
                      key={`${relationship}-${source.UID}-${target.UID}`}
                      id={`${relationship}-${source.UID}-${target.UID}`}
                    >
                      <Cell>
                        <div className="flex min-h-10 items-center text-sm">
                          <Link
                            href={source['@id']}
                            className={`
                              text-quanta-sapphire
                              hover:underline
                            `}
                          >
                            {source.title || source['@id']}
                          </Link>
                        </div>
                      </Cell>
                      <Cell>
                        <div className="flex min-h-10 items-center text-sm text-quanta-space">
                          {source.review_state || '—'}
                        </div>
                      </Cell>
                      <Cell>
                        <div className="flex min-h-10 items-center text-sm text-quanta-space">
                          {source.type_title || source['@type']}
                        </div>
                      </Cell>
                    </Row>
                  )),
                ])}
              </TableBody>
            </Table>
          )}
        </div>
      </div>
    </div>
  );
}

export default LinksToItem;
