import { useCallback, useEffect, useId, useState } from 'react';
import type { FormEvent, ReactNode, Ref } from 'react';
import {
  Button,
  Dialog,
  Heading,
  Link,
  Menu,
  MenuItem,
  MenuTrigger,
  Modal,
  Switch,
  TextAreaField,
  TextField,
} from '@plone/quanta';
import { ArrowdownIcon, ArrowupIcon, BinIcon, EditIcon } from '@plone/icons';
import {
  useNavigate,
  useTranslate,
} from '../../provider/ControlPanelsProvider';
import { useDriverData } from '../../shared/useDriverData';
import { useContentRulesDriver } from '../driver';
import { isSiteEvent } from '../events';
import { messages } from '../messages';
import { CONTENT_RULES_BASE_PATH, defaultPlaceHref } from '../paths';
import { ruleStatus } from '../status';
import type { RuleStatus } from '../status';
import type {
  AssignmentChanges,
  ElementKind,
  Rule,
  RuleAssignment,
  RuleChanges,
  RulePlace,
} from '../types';
import { useChange } from '../useChange';
import { useEventTitle } from '../useEventTitle';
import { useFocusAfter } from '../useFocusAfter';
import { DeleteRuleDialog } from './DeleteRuleDialog';
import { ElementSheet } from './ElementSheet';
import type { ElementTarget } from './ElementSheet';
import { PlacePicker } from './PlacePicker';
import { StatusBadge } from './StatusBadge';

export interface RulePageProps {
  id: string;
  /** Where the control panel lives. */
  basePath?: string;
  /** The URL of the page with a place's rules. */
  placeHref?: (path: string) => string;
}

const STATUS_HELP: Record<
  RuleStatus,
  (typeof messages)[keyof typeof messages]
> = {
  off: messages.statusOffHelp,
  noPlace: messages.statusNoPlaceHelp,
  noActions: messages.statusNoActionsHelp,
  paused: messages.statusPausedHelp,
  running: messages.statusRunningHelp,
};

/**
 * A rule on one page, read from top to bottom as a sentence: when it starts,
 * if its conditions hold, then what it does, and where. Every change is
 * saved at once.
 */
export function RulePage({
  id,
  basePath = CONTENT_RULES_BASE_PATH,
  placeHref = defaultPlaceHref,
}: RulePageProps) {
  const t = useTranslate();
  const navigate = useNavigate();
  const eventTitle = useEventTitle();
  const driver = useContentRulesDriver();
  const { run, isSaving } = useChange();

  const loadRule = useCallback(() => driver.getRule(id), [driver, id]);
  const { data: rule, error, reload, setData } = useDriverData(loadRule);
  const loadPlaces = useCallback(
    () => driver.listAssignments(id),
    [driver, id],
  );
  const places = useDriverData(loadPlaces);

  const [target, setTarget] = useState<ElementTarget | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  if (error && !rule) {
    return (
      <div role="alert" className="flex items-center gap-3 text-sm">
        <span>{t(messages.notFound)}</span>
        <Button accent onPress={() => void reload()}>
          {t(messages.retry)}
        </Button>
      </div>
    );
  }
  if (!rule) return <p className="text-sm">{t(messages.loading)}</p>;

  const update = async (changes: RuleChanges, success?: string) => {
    const before = rule;
    setData((current) => current && { ...current, ...changes });
    const saved = await run(() => driver.updateRule(id, changes), success);
    if (!saved) setData(() => before);
    return saved;
  };

  const changePlaces = async (
    change: () => Promise<void>,
    success?: string,
  ) => {
    const saved = await run(change, success);
    await Promise.all([reload(), places.reload()]);
    return saved;
  };

  const status = ruleStatus(rule, places.data);
  const siteOnly = isSiteEvent(rule.event);
  const placeTitle = (place: RulePlace) =>
    place.path === '/' ? t(messages.wholeSite) : place.title;
  const activePlaces = places.data?.filter((place) => place.enabled);

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-1">
          <Link
            href={basePath}
            className={`
              self-start text-[13px] font-medium text-quanta-sapphire no-underline
              hover:text-quanta-royal
            `}
          >
            {t(messages.back)}
          </Link>
          <div className="flex items-center gap-2">
            <h1
              className={`
                documentFirstHeading text-[28px] leading-[34px] font-bold text-quanta-denim
              `}
            >
              {rule.title}
            </h1>
            <Button
              variant="icon"
              aria-label={t(messages.editDetails)}
              onPress={() => setIsEditing(true)}
            >
              <EditIcon size="sm" aria-hidden />
            </Button>
          </div>
          {rule.description && (
            <p className="max-w-prose text-sm text-quanta-iron">
              {rule.description}
            </p>
          )}
        </div>
        <Switch
          isSelected={rule.enabled}
          isDisabled={isSaving}
          onChange={(enabled) => void update({ enabled })}
        >
          {t(messages.ruleSwitch)}
        </Switch>
      </header>

      <p
        role="status"
        className={`
          flex flex-wrap items-center gap-3 rounded-md bg-quanta-snow px-4 py-3 text-sm
          text-quanta-denim
        `}
      >
        <StatusBadge status={status} />
        <span>
          {t(STATUS_HELP[status], {
            places: (activePlaces ?? rule.places).map(placeTitle).join(', '),
          })}
        </span>
      </p>

      <Step title={t(messages.when)} help={t(messages.whenHelp)}>
        <p className="text-base font-medium text-quanta-denim">
          {eventTitle(rule.event)}
        </p>
      </Step>

      <ElementsStep
        kind="condition"
        rule={rule}
        onOpen={setTarget}
        onChanged={reload}
      />
      <ElementsStep
        kind="action"
        rule={rule}
        onOpen={setTarget}
        onChanged={reload}
      />

      <PlacesStep
        rule={rule}
        places={places.data}
        error={places.error}
        onRetry={() => void places.reload()}
        siteOnly={siteOnly}
        placeTitle={placeTitle}
        placeHref={placeHref}
        isSaving={isSaving}
        onAdd={(place) =>
          changePlaces(
            () => driver.assignRule(id, place.path),
            t(messages.placeAdded, { title: placeTitle(place) }),
          )
        }
        onUpdate={(place, changes) =>
          void changePlaces(() =>
            driver.updateAssignment(id, place.path, changes),
          )
        }
        onRemove={(place) =>
          void changePlaces(
            () => driver.unassignRule(id, place.path),
            t(messages.placeRemoved, { title: placeTitle(place) }),
          )
        }
      />

      <Step title={t(messages.options)}>
        <div className="flex flex-col gap-4">
          <Switch
            isSelected={rule.stop}
            isDisabled={isSaving}
            description={t(messages.stopHelp)}
            onChange={(stop) => void update({ stop })}
          >
            {t(messages.stop)}
          </Switch>
          <Switch
            isSelected={rule.cascading}
            isDisabled={isSaving}
            description={t(messages.cascadingHelp)}
            onChange={(cascading) => void update({ cascading })}
          >
            {t(messages.cascading)}
          </Switch>
        </div>
      </Step>

      <div className="flex justify-end">
        <Button variant="destructive" onPress={() => setIsDeleting(true)}>
          {t(messages.deleteConfirm)}
        </Button>
      </div>

      <ElementSheet
        ruleId={id}
        target={target}
        onClose={() => setTarget(null)}
        onSaved={() => void reload()}
      />
      <DetailsDialog
        rule={rule}
        isOpen={isEditing}
        onClose={() => setIsEditing(false)}
        onSave={(changes) => update(changes, t(messages.saved))}
      />
      <DeleteRuleDialog
        rule={isDeleting ? rule : null}
        onClose={() => setIsDeleting(false)}
        onDeleted={() => navigate(basePath)}
      />
    </div>
  );
}

/** One part of the rule: its word on the left, what it says on the right. */
function Step({
  contentRef,
  title,
  help,
  children,
}: {
  contentRef?: Ref<HTMLDivElement>;
  title: string;
  help?: string;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <section
      aria-labelledby={id}
      className={`
        grid gap-x-6 gap-y-3 border-t border-quanta-smoke pt-6
        md:grid-cols-[12rem_minmax(0,1fr)]
      `}
    >
      <div className="flex flex-col gap-1">
        <h2 id={id} className="text-xl font-bold text-quanta-denim">
          {title}
        </h2>
        {help && <p className="text-[13px] text-quanta-iron">{help}</p>}
      </div>
      <div ref={contentRef} className="flex min-w-0 flex-col items-start gap-3">
        {children}
      </div>
    </section>
  );
}

const rowStyles = `
  flex w-full flex-wrap items-center gap-x-4 gap-y-2 rounded-md border border-quanta-smoke
  bg-quanta-air px-4 py-3
`;

/** The conditions or the actions of a rule. */
function ElementsStep({
  kind,
  rule,
  onOpen,
  onChanged,
}: {
  kind: ElementKind;
  rule: Rule;
  onOpen: (target: ElementTarget) => void;
  onChanged: () => Promise<void>;
}) {
  const t = useTranslate();
  const driver = useContentRulesDriver();
  const { run, isSaving } = useChange();
  const { ref, focusAfter } = useFocusAfter<HTMLDivElement>(isSaving);
  const isAction = kind === 'action';
  const elements = isAction ? rule.actions : rule.conditions;
  const types = isAction ? rule.addableActions : rule.addableConditions;

  // The positions of the others change, so load the rule again before
  // anything else can be pressed.
  const change = (work: () => Promise<void>, success?: string) =>
    run(async () => {
      try {
        await work();
      } finally {
        await onChanged();
      }
    }, success);

  const move = (index: number, direction: 'up' | 'down') => {
    const next = direction === 'up' ? index - 1 : index + 1;
    // The focus stays with the moved action.
    focusAfter(`${direction}-${next}`, `up-${next}`, `down-${next}`);
    void change(() => driver.moveElement(rule.id, kind, index, direction));
  };

  return (
    <Step
      contentRef={ref}
      title={t(isAction ? messages.then : messages.if)}
      help={t(isAction ? messages.thenHelp : messages.ifHelp)}
    >
      {elements.length === 0 ? (
        <p className="text-sm text-quanta-iron">
          {t(isAction ? messages.noActions : messages.noConditions)}
        </p>
      ) : (
        <ol className="m-0 flex w-full list-none flex-col gap-2 p-0">
          {elements.map((element, index) => {
            const { title } = element;
            return (
              <li key={`${index}-${title}`} className={rowStyles}>
                {isAction && (
                  <span
                    aria-hidden
                    className={`
                      flex size-6 shrink-0 items-center justify-center rounded-full bg-quanta-arctic
                      text-xs font-semibold text-quanta-royal
                    `}
                  >
                    {index + 1}
                  </span>
                )}
                <div className="flex min-w-40 flex-1 flex-col">
                  <span className="font-medium text-quanta-denim">{title}</span>
                  {element.summary && element.summary !== title && (
                    <span className="text-sm break-words text-quanta-iron">
                      {element.summary}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1">
                  {isAction && elements.length > 1 && (
                    <>
                      <Button
                        variant="icon"
                        aria-label={t(messages.moveUp, { title })}
                        isDisabled={isSaving || index === 0}
                        data-focus={`up-${index}`}
                        onPress={() => move(index, 'up')}
                      >
                        <ArrowupIcon size="sm" aria-hidden />
                      </Button>
                      <Button
                        variant="icon"
                        aria-label={t(messages.moveDown, { title })}
                        isDisabled={isSaving || index === elements.length - 1}
                        data-focus={`down-${index}`}
                        onPress={() => move(index, 'down')}
                      >
                        <ArrowdownIcon size="sm" aria-hidden />
                      </Button>
                    </>
                  )}
                  {element.isEditable && (
                    <Button
                      variant="icon"
                      aria-label={t(messages.editElement, { title })}
                      isDisabled={isSaving}
                      onPress={() => onOpen({ kind, title, index })}
                    >
                      <EditIcon size="sm" aria-hidden />
                    </Button>
                  )}
                  <Button
                    variant="icon"
                    aria-label={t(messages.removeElement, { title })}
                    isDisabled={isSaving}
                    onPress={() => {
                      focusAfter('add');
                      void change(
                        () => driver.deleteElement(rule.id, kind, index),
                        t(messages.elementRemoved, { title }),
                      );
                    }}
                  >
                    <BinIcon size="sm" aria-hidden />
                  </Button>
                </div>
              </li>
            );
          })}
        </ol>
      )}
      <MenuTrigger>
        <Button accent isDisabled={isSaving} data-focus="add">
          {t(isAction ? messages.addAction : messages.addCondition)}
        </Button>
        <Menu
          aria-label={t(isAction ? messages.addAction : messages.addCondition)}
          items={types}
          onAction={(key) => {
            const type = types.find((entry) => entry.id === key);
            if (!type) return;
            if (Object.keys(type.schema.properties).length) {
              onOpen({ kind, title: type.title, type });
            } else {
              // Nothing to set, so nothing to ask.
              void change(
                () => driver.addElement(rule.id, kind, type.id, {}),
                t(messages.elementAdded, { title: type.title }),
              );
            }
          }}
        >
          {(type) => (
            <MenuItem id={type.id} textValue={type.title}>
              <span className="flex flex-col">
                <span>{type.title}</span>
                <span className="text-xs opacity-70">{type.description}</span>
              </span>
            </MenuItem>
          )}
        </Menu>
      </MenuTrigger>
    </Step>
  );
}

/** Where the rule runs, with how it applies in each place. */
function PlacesStep({
  rule,
  places,
  error,
  onRetry,
  siteOnly,
  placeTitle,
  placeHref,
  isSaving,
  onAdd,
  onUpdate,
  onRemove,
}: {
  rule: Rule;
  places?: RuleAssignment[];
  error?: Error;
  onRetry: () => void;
  /** The event only happens on the site itself. */
  siteOnly: boolean;
  placeTitle: (place: RulePlace) => string;
  placeHref: (path: string) => string;
  isSaving: boolean;
  onAdd: (place: RulePlace) => Promise<boolean>;
  onUpdate: (place: RuleAssignment, changes: AssignmentChanges) => void;
  onRemove: (place: RuleAssignment) => void;
}) {
  const t = useTranslate();
  // A new picker after each place, so it starts empty.
  const [added, setAdded] = useState(0);
  const isEverywhere = rule.places.some((place) => place.path === '/');

  return (
    <Step
      title={t(messages.where)}
      help={t(siteOnly ? messages.whereSiteHelp : messages.whereHelp)}
    >
      {error ? (
        <div role="alert" className="flex items-center gap-3 text-sm">
          <span>{t(messages.placesError)}</span>
          <Button accent onPress={onRetry}>
            {t(messages.retry)}
          </Button>
        </div>
      ) : !places ? (
        <p className="text-sm">{t(messages.loading)}</p>
      ) : places.length === 0 ? (
        <p className="text-sm text-quanta-iron">{t(messages.noPlaces)}</p>
      ) : (
        <ul className="m-0 flex w-full list-none flex-col gap-2 p-0">
          {places.map((place) => {
            const title = placeTitle(place);
            return (
              <li key={place.path} className={rowStyles}>
                <div className="flex min-w-40 flex-1 flex-col">
                  <Link
                    href={placeHref(place.path)}
                    className="self-start font-medium"
                  >
                    {title}
                  </Link>
                  {place.path !== '/' && (
                    <span className="text-[13px] text-quanta-iron">
                      {place.path}
                    </span>
                  )}
                </div>
                <Switch
                  aria-label={t(messages.activeIn, { title })}
                  isSelected={place.enabled}
                  isDisabled={isSaving}
                  onChange={(enabled) => onUpdate(place, { enabled })}
                >
                  {t(messages.activeHere)}
                </Switch>
                {!siteOnly && (
                  <Switch
                    aria-label={t(messages.subfoldersOf, { title })}
                    isSelected={place.subfolders}
                    isDisabled={isSaving}
                    onChange={(subfolders) => onUpdate(place, { subfolders })}
                  >
                    {t(messages.includeSubfolders)}
                  </Switch>
                )}
                <Button
                  variant="icon"
                  aria-label={t(messages.removePlace, { title })}
                  isDisabled={isSaving}
                  onPress={() => onRemove(place)}
                >
                  <BinIcon size="sm" aria-hidden />
                </Button>
              </li>
            );
          })}
        </ul>
      )}
      {siteOnly ? (
        !isEverywhere && (
          <Button
            accent
            isDisabled={isSaving}
            onPress={() => void onAdd({ path: '/', title: '' })}
          >
            {t(messages.addWholeSite)}
          </Button>
        )
      ) : (
        <div className="w-full max-w-sm">
          <PlacePicker
            key={added}
            label={t(messages.addPlace)}
            allowsSite
            exclude={rule.places.map((place) => place.path)}
            onChange={async (place) => {
              if (place && (await onAdd(place))) {
                setAdded((count) => count + 1);
              }
            }}
          />
        </div>
      )}
    </Step>
  );
}

/** Edits the rule's name and description. */
function DetailsDialog({
  rule,
  isOpen,
  onClose,
  onSave,
}: {
  rule: Rule;
  isOpen: boolean;
  onClose: () => void;
  onSave: (changes: RuleChanges) => Promise<boolean>;
}) {
  const t = useTranslate();
  const [title, setTitle] = useState(rule.title);
  const [description, setDescription] = useState(rule.description);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setTitle(rule.title);
    setDescription(rule.description);
    // Only when it opens: the rule changes while it saves.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!title.trim() || isSaving) return;
    setIsSaving(true);
    const saved = await onSave({
      title: title.trim(),
      description: description.trim(),
    });
    setIsSaving(false);
    if (saved) onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onOpenChange={(open) => !open && onClose()}
      isDismissable
    >
      <Dialog className="mx-auto w-full p-8">
        <form onSubmit={onSubmit} className="flex flex-col gap-5">
          <Heading slot="title" className="text-xl font-semibold">
            {t(messages.editDetails)}
          </Heading>
          <TextField
            label={t(messages.name)}
            value={title}
            onChange={setTitle}
            isRequired
            autoFocus
          />
          <TextAreaField
            label={t(messages.ruleDescription)}
            value={description}
            onChange={setDescription}
          />
          <div className="flex justify-end gap-2">
            <Button onPress={onClose}>{t(messages.cancel)}</Button>
            <Button
              type="submit"
              variant="primary"
              accent
              isDisabled={!title.trim()}
              isPending={isSaving}
            >
              {t(messages.save)}
            </Button>
          </div>
        </form>
      </Dialog>
    </Modal>
  );
}
