import { useCallback, useState } from 'react';
import type { ReactNode } from 'react';
import { Button, Link, Select, Switch } from '@plone/quanta';
import { ArrowdownIcon, ArrowupIcon, BinIcon } from '@plone/icons';
import {
  useNavigate,
  useTranslate,
} from '../../provider/ControlPanelsProvider';
import { useDriverData } from '../../shared/useDriverData';
import { useContentRulesDriver } from '../driver';
import { messages } from '../messages';
import {
  CONTENT_RULES_BASE_PATH,
  contentRuleHref,
  defaultPlaceHref,
} from '../paths';
import type { AssignedRule, RulePlace } from '../types';
import { useChange } from '../useChange';
import { useEventTitle } from '../useEventTitle';
import { useFocusAfter } from '../useFocusAfter';
import { AddRuleDialog } from './AddRuleDialog';
import { StatusBadge } from './StatusBadge';

export interface PlaceRulesPageProps {
  /** The folder, or the site itself (`/`). */
  place: RulePlace;
  /** Where the control panel lives. */
  basePath?: string;
  /** The URL of the page with a place's rules. */
  placeHref?: (path: string) => string;
}

const listStyles = 'm-0 flex w-full list-none flex-col gap-2 p-0';
const rowStyles = `
  flex flex-wrap items-center gap-x-4 gap-y-2 rounded-md border border-quanta-smoke bg-quanta-air
  px-4 py-3
`;

/**
 * The rules of a folder, from the folder's side: the ones set on it, the
 * ones that reach it from above, and new ones that start with this place.
 */
export function PlaceRulesPage({
  place,
  basePath = CONTENT_RULES_BASE_PATH,
  placeHref = defaultPlaceHref,
}: PlaceRulesPageProps) {
  const t = useTranslate();
  const navigate = useNavigate();
  const eventTitle = useEventTitle();
  const driver = useContentRulesDriver();
  const { run, isSaving } = useChange();
  const { ref, focusAfter } = useFocusAfter<HTMLDivElement>(isSaving);
  const { path } = place;

  const load = useCallback(() => driver.getPlaceRules(path), [driver, path]);
  const { data, error, reload } = useDriverData(load);
  const [isAdding, setIsAdding] = useState(false);

  const change = (work: () => Promise<void>, success?: string) =>
    void run(async () => {
      try {
        await work();
      } finally {
        await reload();
      }
    }, success);

  const move = (rule: AssignedRule, direction: 'up' | 'down') => {
    // The focus stays with the moved rule.
    focusAfter(`${direction}-${rule.id}`, `up-${rule.id}`, `down-${rule.id}`);
    change(() => driver.moveAssignment(rule.id, path, direction));
  };

  const isSite = path === '/';
  const placeName = isSite ? t(messages.wholeSite) : place.title;

  const ruleTitle = (rule: { id: string; title: string; event: string }) => (
    <div className="flex min-w-48 flex-1 flex-col">
      <Link
        href={contentRuleHref(basePath, rule.id)}
        className="self-start font-medium"
      >
        {rule.title}
      </Link>
      <span className="text-[13px] text-quanta-iron">
        {eventTitle(rule.event)}
      </span>
    </div>
  );

  const assignedRow = (
    rule: AssignedRule,
    index: number,
    all: AssignedRule[],
  ) => (
    <li key={rule.id} className={rowStyles}>
      {ruleTitle(rule)}
      {!rule.ruleEnabled && (
        <span className="flex items-center gap-2 text-[13px] text-quanta-iron">
          <StatusBadge status="off" />
          {t(messages.ruleIsOff)}
        </span>
      )}
      <Switch
        aria-label={t(messages.activeIn, { title: rule.title })}
        isSelected={rule.enabled}
        isDisabled={isSaving}
        onChange={(enabled) =>
          change(() => driver.updateAssignment(rule.id, path, { enabled }))
        }
      >
        {t(messages.activeHere)}
      </Switch>
      <Switch
        aria-label={t(messages.subfoldersOf, { title: rule.title })}
        isSelected={rule.subfolders}
        isDisabled={isSaving}
        onChange={(subfolders) =>
          change(() => driver.updateAssignment(rule.id, path, { subfolders }))
        }
      >
        {t(messages.includeSubfolders)}
      </Switch>
      <div className="flex items-center gap-1">
        {all.length > 1 && (
          <>
            <Button
              variant="icon"
              aria-label={t(messages.moveUp, { title: rule.title })}
              isDisabled={isSaving || index === 0}
              data-focus={`up-${rule.id}`}
              onPress={() => move(rule, 'up')}
            >
              <ArrowupIcon size="sm" aria-hidden />
            </Button>
            <Button
              variant="icon"
              aria-label={t(messages.moveDown, { title: rule.title })}
              isDisabled={isSaving || index === all.length - 1}
              data-focus={`down-${rule.id}`}
              onPress={() => move(rule, 'down')}
            >
              <ArrowdownIcon size="sm" aria-hidden />
            </Button>
          </>
        )}
        <Button
          variant="icon"
          aria-label={t(messages.removePlace, { title: rule.title })}
          isDisabled={isSaving}
          onPress={() =>
            change(
              () => driver.unassignRule(rule.id, path),
              t(messages.elementRemoved, { title: rule.title }),
            )
          }
        >
          <BinIcon size="sm" aria-hidden />
        </Button>
      </div>
    </li>
  );

  return (
    <div ref={ref} className="flex flex-col gap-8">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <Link
            href={basePath}
            className={`
              self-start text-[13px] font-medium text-quanta-sapphire no-underline
              hover:text-quanta-royal
            `}
          >
            {t(messages.allRules)}
          </Link>
          <h1
            className={`documentFirstHeading text-[28px] leading-[34px] font-bold text-quanta-denim`}
          >
            {isSite
              ? t(messages.placeTitleSite)
              : t(messages.placeTitle, { title: place.title })}
          </h1>
          <p className="max-w-prose text-sm text-quanta-iron">
            {t(messages.placeDescription)}
          </p>
        </div>
        <Button variant="primary" accent onPress={() => setIsAdding(true)}>
          {t(messages.newRuleHere)}
        </Button>
      </header>

      {error && !data ? (
        <div role="alert" className="flex items-center gap-3 text-sm">
          <span>{t(messages.loadError)}</span>
          <Button accent onPress={() => void reload()}>
            {t(messages.retry)}
          </Button>
        </div>
      ) : !data ? (
        <p className="text-sm">{t(messages.loading)}</p>
      ) : (
        <>
          <Section title={t(messages.rulesHere)}>
            {data.assigned.length ? (
              <ol className={listStyles}>{data.assigned.map(assignedRow)}</ol>
            ) : (
              <p className="text-sm text-quanta-iron">
                {t(messages.noRulesHere)}
              </p>
            )}
            {data.available.length > 0 && (
              <Select
                // Starts empty again after each rule.
                key={data.assigned.length}
                className="w-full max-w-sm"
                label={t(messages.addExisting)}
                placeholder={t(messages.chooseValue)}
                isDisabled={isSaving}
                items={data.available.map(({ id, title }) => ({
                  value: id,
                  label: title,
                }))}
                onSelectionChange={(key) => {
                  if (key === null) return;
                  change(
                    () => driver.assignRule(String(key), path),
                    t(messages.placeAdded, { title: placeName }),
                  );
                }}
              />
            )}
          </Section>
          {data.inherited.length > 0 && (
            <Section title={t(messages.inherited)}>
              <ul className={listStyles}>
                {data.inherited.map((rule) => (
                  <li key={`${rule.from} ${rule.id}`} className={rowStyles}>
                    {ruleTitle(rule)}
                    {!rule.enabled && <StatusBadge status="off" />}
                    <Link href={placeHref(rule.from)} className="text-sm">
                      {t(messages.inheritedFrom, {
                        place:
                          rule.from === '/' ? t(messages.wholeSite) : rule.from,
                      })}
                    </Link>
                  </li>
                ))}
              </ul>
            </Section>
          )}
        </>
      )}

      <AddRuleDialog
        isOpen={isAdding}
        onOpenChange={setIsAdding}
        place={place}
        onCreated={(id) => navigate(contentRuleHref(basePath, id))}
      />
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col items-start gap-3">
      <h2 className="text-lg font-bold text-quanta-denim">{title}</h2>
      {children}
    </section>
  );
}
