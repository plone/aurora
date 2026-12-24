import { useCallback, useState } from 'react';
import {
  Button,
  Cell,
  Column,
  Link,
  Menu,
  MenuItem,
  MenuTrigger,
  Row,
  SearchField,
  Switch,
  Table,
  TableBody,
  TableHeader,
  ToggleButton,
  ToggleButtonGroup,
} from '@plone/quanta';
import { MoreoptionsIcon } from '@plone/icons';
import {
  useNavigate,
  useTranslate,
} from '../../provider/ControlPanelsProvider';
import { useDriverData } from '../../shared/useDriverData';
import { useContentRulesDriver } from '../driver';
import { messages } from '../messages';
import { CONTENT_RULES_BASE_PATH, contentRuleHref } from '../paths';
import { ruleStatus } from '../status';
import type { Rule, RuleSummary } from '../types';
import { useChange } from '../useChange';
import { useEventTitle } from '../useEventTitle';
import { AddRuleDialog } from './AddRuleDialog';
import { DeleteRuleDialog } from './DeleteRuleDialog';
import { StatusBadge } from './StatusBadge';

export interface RulesListProps {
  /** Where the control panel lives. Rule pages are below it. */
  basePath?: string;
  /** Links back to the app's site setup. */
  siteSetupHref?: string;
}

type Filter = 'all' | 'attention' | 'off';

// Where the table doesn't fit, such as on a phone, each row is a card instead:
// the name, the switch and the menu in its first line, and what the rule does
// and where below. React Aria sets the roles of the table's elements, so they
// stay when their `display` changes, and it sizes the table in its `style`.
const tableStyles = `
  max-h-none
  @max-3xl:[&_table]:block @max-3xl:[&_table]:w-full! @max-3xl:[&_tbody]:block
  @max-3xl:[&_thead]:sr-only
`;
const rowStyles = `
  @max-3xl:grid @max-3xl:grid-cols-[minmax(0,1fr)_auto_auto] @max-3xl:items-center @max-3xl:gap-x-2
  @max-3xl:border-b @max-3xl:border-b-quanta-smoke @max-3xl:py-2
`;
const cellStyles = `
  @max-3xl:block @max-3xl:h-auto @max-3xl:border-b-0 @max-3xl:whitespace-normal
`;
const firstLineStyles = `${cellStyles} @max-3xl:row-start-1 @max-3xl:px-1`;
const lineStyles = `${cellStyles} @max-3xl:col-span-full`;

/** A rule of the list: its details come after the first paint. */
type ListedRule = RuleSummary & Partial<Rule>;

const needsAttention = (rule: ListedRule) =>
  !['off', 'running'].includes(ruleStatus(rule));

/**
 * The content rules control panel's start page: every rule as a sentence,
 * with whether it runs and, when it can't, why.
 */
export function RulesList({
  basePath = CONTENT_RULES_BASE_PATH,
  siteSetupHref,
}: RulesListProps) {
  const t = useTranslate();
  const navigate = useNavigate();
  const eventTitle = useEventTitle();
  const driver = useContentRulesDriver();
  const { run } = useChange();

  const load = useCallback(
    async (): Promise<ListedRule[]> => driver.listRules(),
    [driver],
  );
  const { data, error, isLoading, reload, setData } = useDriverData(load);
  const loadDetails = useCallback(() => driver.listRuleDetails(), [driver]);
  const { data: details } = useDriverData(loadDetails);

  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [isAdding, setIsAdding] = useState(false);
  const [deleting, setDeleting] = useState<ListedRule | null>(null);

  const rules = (data ?? []).map((rule): ListedRule => {
    const detail = details?.find((entry) => entry.id === rule.id);
    // The switch may have changed since the details loaded.
    return detail ? { ...detail, enabled: rule.enabled } : rule;
  });

  const whereOf = (rule: ListedRule) =>
    (rule.places ?? []).map((place) =>
      place.path === '/' ? t(messages.wholeSite) : place.title,
    );
  const query = search.trim().toLowerCase();
  const attention = rules.filter(needsAttention);
  const off = rules.filter((rule) => !rule.enabled);
  const shown = { all: rules, attention, off }[filter].filter(
    (rule) =>
      !query ||
      [
        rule.title,
        rule.description,
        eventTitle(rule.event),
        ...(rule.conditions ?? []).map(({ summary }) => summary),
        ...(rule.actions ?? []).map(({ summary }) => summary),
        ...whereOf(rule),
      ].some((text) => text.toLowerCase().includes(query)),
  );

  const setEnabled = async (rule: ListedRule, enabled: boolean) => {
    const change = (value: boolean) =>
      setData((current) =>
        current?.map((entry) =>
          entry.id === rule.id ? { ...entry, enabled: value } : entry,
        ),
      );
    change(enabled);
    // The switch says it all: no notification when it works.
    const saved = await run(() => driver.updateRule(rule.id, { enabled }));
    if (!saved) change(!enabled);
  };

  return (
    <div className="flex flex-col">
      <header className="mb-8 flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          {siteSetupHref && (
            <Link
              href={siteSetupHref}
              className={`
                self-start text-[13px] font-medium text-quanta-sapphire no-underline
                hover:text-quanta-royal
              `}
            >
              {t(messages.siteSetup)}
            </Link>
          )}
          <h1
            className={`documentFirstHeading text-[28px] leading-[34px] font-bold text-quanta-denim`}
          >
            {t(messages.title)}
          </h1>
          <p className="max-w-prose text-sm text-quanta-iron">
            {t(messages.description)}
          </p>
        </div>
        <Button variant="primary" accent onPress={() => setIsAdding(true)}>
          {t(messages.addRule)}
        </Button>
      </header>

      {driver.capabilities.siteSwitch && <SiteSwitch />}

      {error ? (
        <div role="alert" className="flex items-center gap-3 text-sm">
          <span>{t(messages.loadError)}</span>
          <Button accent onPress={() => void reload()}>
            {t(messages.retry)}
          </Button>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-end gap-x-4 gap-y-3">
            <SearchField
              label={t(messages.filter)}
              placeholder={t(messages.filterPlaceholder)}
              value={search}
              onChange={setSearch}
              className={`
                w-full
                sm:max-w-xs
              `}
            />
            <ToggleButtonGroup
              aria-label={t(messages.show)}
              selectionMode="single"
              disallowEmptySelection
              selectedKeys={[filter]}
              onSelectionChange={(keys) => {
                const [key] = [...keys];
                if (key) setFilter(key as Filter);
              }}
            >
              <ToggleButton id="all">
                {t(messages.showAll, { count: rules.length })}
              </ToggleButton>
              <ToggleButton id="attention">
                {t(messages.showAttention, { count: attention.length })}
              </ToggleButton>
              <ToggleButton id="off">
                {t(messages.showOff, { count: off.length })}
              </ToggleButton>
            </ToggleButtonGroup>
          </div>

          <div className="@container">
            <Table aria-label={t(messages.title)} className={tableStyles}>
              <TableHeader>
                <Column id="rule" isRowHeader width="3fr" minWidth={220}>
                  {t(messages.columnRule)}
                </Column>
                <Column id="what" width="3fr" minWidth={240}>
                  {t(messages.columnWhat)}
                </Column>
                <Column id="where" width="1fr" minWidth={130}>
                  {t(messages.columnWhere)}
                </Column>
                <Column id="on" width={80}>
                  {t(messages.columnOn)}
                </Column>
                <Column id="actions" width={56}>
                  <span className="sr-only">{t(messages.columnActions)}</span>
                </Column>
              </TableHeader>
              <TableBody
                items={shown}
                dependencies={[details, data]}
                renderEmptyState={() => (
                  <div className="px-4 py-10 text-center text-quanta-iron not-italic">
                    {isLoading && !data
                      ? t(messages.loading)
                      : rules.length
                        ? t(messages.noMatches)
                        : t(messages.empty)}
                  </div>
                )}
              >
                {(rule) => {
                  const where = whereOf(rule);
                  return (
                    <Row
                      id={rule.id}
                      href={contentRuleHref(basePath, rule.id)}
                      textValue={rule.title}
                      className={rowStyles}
                    >
                      <Cell
                        className={`
                          ${cellStyles}
                          @max-3xl:row-start-1
                        `}
                      >
                        <div className="flex min-w-0 flex-col items-start gap-1 py-1">
                          <span className="leading-5 font-semibold text-quanta-denim">
                            {rule.title}
                          </span>
                          {needsAttention(rule) && (
                            <StatusBadge status={ruleStatus(rule)} />
                          )}
                        </div>
                      </Cell>
                      <Cell className={lineStyles}>
                        <div
                          className={`
                            flex min-w-0 flex-col py-1 text-[13px] leading-5 whitespace-normal
                          `}
                        >
                          <span className="font-medium text-quanta-denim">
                            {eventTitle(rule.event)}
                          </span>
                          {!!rule.conditions?.length && (
                            <span className="line-clamp-2 break-words text-quanta-iron">
                              {t(messages.ifSummary, {
                                conditions: rule.conditions
                                  .map(({ summary }) => summary)
                                  .join(' · '),
                              })}
                            </span>
                          )}
                          {!!rule.actions?.length && (
                            <span className="line-clamp-2 break-words text-quanta-iron">
                              {t(messages.thenSummary, {
                                actions: rule.actions
                                  .map(({ summary }) => summary)
                                  .join(' · '),
                              })}
                            </span>
                          )}
                        </div>
                      </Cell>
                      <Cell
                        className={`
                          ${lineStyles}
                          ${where.length ? '' : '@max-3xl:hidden'}
                        `}
                      >
                        <span
                          className={`
                            mr-2 text-[13px] text-quanta-iron
                            @3xl:hidden
                          `}
                        >
                          {t(messages.columnWhere)}
                        </span>
                        {where.slice(0, 2).join(', ')}
                        {where.length > 2 &&
                          ` ${t(messages.morePlaces, { count: where.length - 2 })}`}
                      </Cell>
                      <Cell className={firstLineStyles}>
                        <Switch
                          aria-label={t(messages.ruleOn, { title: rule.title })}
                          isSelected={rule.enabled}
                          onChange={(value) => void setEnabled(rule, value)}
                        >
                          {null}
                        </Switch>
                      </Cell>
                      <Cell className={firstLineStyles}>
                        <MenuTrigger>
                          <Button
                            variant="icon"
                            aria-label={t(messages.actionsFor, {
                              title: rule.title,
                            })}
                          >
                            <MoreoptionsIcon size="sm" aria-hidden />
                          </Button>
                          <Menu
                            aria-label={t(messages.actionsFor, {
                              title: rule.title,
                            })}
                          >
                            <MenuItem href={contentRuleHref(basePath, rule.id)}>
                              {t(messages.edit)}
                            </MenuItem>
                            <MenuItem onAction={() => setDeleting(rule)}>
                              {t(messages.delete)}
                            </MenuItem>
                          </Menu>
                        </MenuTrigger>
                      </Cell>
                    </Row>
                  );
                }}
              </TableBody>
            </Table>
          </div>
        </div>
      )}

      <AddRuleDialog
        isOpen={isAdding}
        onOpenChange={setIsAdding}
        onCreated={(id) => navigate(contentRuleHref(basePath, id))}
      />
      <DeleteRuleDialog
        rule={deleting}
        onClose={() => setDeleting(null)}
        onDeleted={() => void reload()}
      />
    </div>
  );
}

/** Whether rules run at all, for the backends that can tell. */
function SiteSwitch() {
  const t = useTranslate();
  const driver = useContentRulesDriver();
  const { run } = useChange();
  const load = useCallback(
    async () => (await driver.getSettings?.())?.active ?? true,
    [driver],
  );
  const { data: active, setData } = useDriverData(load);
  if (active === undefined) return null;
  return (
    <div className="mb-6 rounded-md border border-quanta-smoke px-4 py-3">
      <Switch
        isSelected={active}
        description={t(messages.siteSwitchHelp)}
        onChange={async (value) => {
          setData(() => value);
          const saved = await run(async () =>
            driver.updateSettings?.({ active: value }),
          );
          if (!saved) setData(() => !value);
        }}
      >
        {t(messages.siteSwitch)}
      </Switch>
    </div>
  );
}
