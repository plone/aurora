import { useCallback, useState } from 'react';
import type { FormEvent } from 'react';
import {
  Button,
  Dialog,
  Heading,
  Modal,
  Select,
  SelectItem,
  SelectSection,
  TextField,
} from '@plone/quanta';
import { useTranslate } from '../../provider/ControlPanelsProvider';
import { useDriverData } from '../../shared/useDriverData';
import { useContentRulesDriver } from '../driver';
import { isSiteEvent, selectableEvents } from '../events';
import { messages } from '../messages';
import type { RulePlace } from '../types';
import { useChange } from '../useChange';
import { useEventTitle } from '../useEventTitle';
import { PlacePicker } from './PlacePicker';

export interface AddRuleDialogProps {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  /** The place the rule is for. Without it, the dialog asks. */
  place?: RulePlace;
  /** Called with the new rule's id, e.g. to go to its page. */
  onCreated: (id: string) => void;
}

/** Creates a rule, turned off: its name, what starts it and where. */
export function AddRuleDialog({
  isOpen,
  onOpenChange,
  ...props
}: AddRuleDialogProps) {
  return (
    <Modal isOpen={isOpen} onOpenChange={onOpenChange} isDismissable>
      <Dialog className="mx-auto w-full p-8">
        <AddRuleForm {...props} onClose={() => onOpenChange(false)} />
      </Dialog>
    </Modal>
  );
}

function AddRuleForm({
  place,
  onCreated,
  onClose,
}: Pick<AddRuleDialogProps, 'place' | 'onCreated'> & { onClose: () => void }) {
  const t = useTranslate();
  const driver = useContentRulesDriver();
  const eventTitle = useEventTitle();
  const { run, isSaving } = useChange();

  const load = useCallback(() => driver.listEvents(), [driver]);
  const { data: events = [], error } = useDriverData(load);

  const [title, setTitle] = useState('');
  const [event, setEvent] = useState<string | null>(null);
  const [path, setPath] = useState<string | null>(place?.path ?? null);
  const onlySite = event !== null && isSiteEvent(event);
  // A folder's own rules never see what happens on the site itself.
  const groups = selectableEvents(events).filter(
    ({ group }) => group !== 'users' || !place || place.path === '/',
  );
  const target = onlySite ? '/' : path;
  const isValid = title.trim() !== '' && event !== null && target !== null;

  const onSubmit = async (submit: FormEvent<HTMLFormElement>) => {
    submit.preventDefault();
    if (!isValid || isSaving) return;
    let id = '';
    const created = await run(
      async () => {
        id = await driver.createRule({
          title: title.trim(),
          event,
          place: target,
        });
      },
      t(messages.created, { title: title.trim() }),
    );
    if (!created) return;
    onClose();
    onCreated(id);
  };

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <Heading slot="title" className="text-xl font-semibold">
          {t(messages.addTitle)}
        </Heading>
        <p className="text-sm text-quanta-iron">{t(messages.addHelp)}</p>
      </div>
      <TextField
        label={t(messages.name)}
        placeholder={t(messages.namePlaceholder)}
        value={title}
        onChange={setTitle}
        isRequired
        autoFocus
      />
      <Select
        label={t(messages.when)}
        description={t(messages.whenHelp)}
        placeholder={t(messages.chooseEvent)}
        selectedKey={event}
        onSelectionChange={(key) => setEvent(key === null ? null : String(key))}
        isInvalid={!!error}
        errorMessage={error?.message}
        isRequired
      >
        {groups.map((group) => (
          <SelectSection
            key={group.group}
            id={group.group}
            title={t(group.title)}
          >
            {group.events.map((item) => (
              <SelectItem key={item.id} id={item.id}>
                {eventTitle(item.id, item.title)}
              </SelectItem>
            ))}
          </SelectSection>
        ))}
      </Select>
      {place || onlySite ? (
        <TextField
          key="fixed"
          label={t(messages.where)}
          value={target === '/' ? t(messages.wholeSite) : (place?.title ?? '')}
          description={onlySite ? t(messages.siteEventHelp) : undefined}
          isReadOnly
        />
      ) : (
        <PlacePicker
          label={t(messages.where)}
          value={path}
          onChange={(next) => setPath(next?.path ?? null)}
          allowsSite
          isRequired
        />
      )}
      <div className="flex justify-end gap-2">
        <Button onPress={onClose}>{t(messages.cancel)}</Button>
        <Button
          type="submit"
          variant="primary"
          accent
          isDisabled={!isValid}
          isPending={isSaving}
        >
          {t(messages.create)}
        </Button>
      </div>
    </form>
  );
}
