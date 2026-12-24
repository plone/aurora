import { useCallback, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Button, Heading, Sheet } from '@plone/quanta';
import { useTranslate } from '../../provider/ControlPanelsProvider';
import { useDriverData } from '../../shared/useDriverData';
import { useContentRulesDriver } from '../driver';
import { defaultValues, missingFields } from '../elementFields';
import { messages } from '../messages';
import type {
  ElementKind,
  ElementSettings,
  ElementType,
  ElementValues,
} from '../types';
import { useChange } from '../useChange';
import { ElementFields } from './ElementFields';

/** What the sheet edits: a new condition or action, or an existing one. */
export type ElementTarget = { kind: ElementKind; title: string } & (
  { type: ElementType } | { index: number }
);

export interface ElementSheetProps {
  ruleId: string;
  /** The sheet is open while there is one. */
  target: ElementTarget | null;
  onClose: () => void;
  onSaved: () => void;
}

/** A side sheet with the settings of a condition or action. */
export function ElementSheet({
  ruleId,
  target,
  onClose,
  onSaved,
}: ElementSheetProps) {
  return (
    <Sheet
      position="right"
      isOpen={target !== null}
      onOpenChange={(isOpen) => !isOpen && onClose()}
    >
      {target && (
        <SheetForm
          ruleId={ruleId}
          target={target}
          onClose={onClose}
          onSaved={onSaved}
        />
      )}
    </Sheet>
  );
}

function SheetForm({
  ruleId,
  target,
  onClose,
  onSaved,
}: ElementSheetProps & { target: ElementTarget }) {
  const t = useTranslate();
  const driver = useContentRulesDriver();
  const { run, isSaving } = useChange();
  const isNew = 'type' in target;

  const load = useCallback(
    async (): Promise<ElementSettings> =>
      'type' in target
        ? {
            schema: target.type.schema,
            values: defaultValues(target.type.schema),
          }
        : driver.getElement(ruleId, target.kind, target.index),
    [driver, ruleId, target],
  );
  const { data, error, reload } = useDriverData(load);
  const [values, setValues] = useState<ElementValues>({});
  const [isChecked, setIsChecked] = useState(false);
  useEffect(() => {
    if (data) setValues(data.values);
  }, [data]);

  const missing = data ? missingFields(data.schema, values) : [];

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!data || isSaving) return;
    setIsChecked(true);
    if (missing.length) return;
    const saved = await run(
      () =>
        'type' in target
          ? driver.addElement(ruleId, target.kind, target.type.id, values)
          : driver.updateElement(ruleId, target.kind, target.index, values),
      isNew
        ? t(messages.elementAdded, { title: target.title })
        : t(messages.saved),
    );
    if (saved) {
      onSaved();
      onClose();
    }
  };

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <Heading slot="title" className="text-lg font-semibold">
          {target.title}
        </Heading>
        {isNew && (
          <p className="text-sm text-quanta-iron">{target.type.description}</p>
        )}
      </div>
      {error ? (
        <div role="alert" className="flex flex-col items-start gap-3 text-sm">
          <span>{t(messages.elementLoadError)}</span>
          <Button accent onPress={() => void reload()}>
            {t(messages.retry)}
          </Button>
        </div>
      ) : data ? (
        <>
          <ElementFields
            schema={data.schema}
            // Before the effect runs, the fields already start with the data.
            values={Object.keys(values).length ? values : data.values}
            onChange={setValues}
            missing={isChecked ? missing : []}
          />
          {'recipients' in data.schema.properties && (
            <p className="text-sm text-quanta-iron">
              {t(messages.mailVariables)}
            </p>
          )}
        </>
      ) : (
        <p className="text-sm">{t(messages.loading)}</p>
      )}
      <div className="flex justify-end gap-2">
        <Button onPress={onClose}>{t(messages.cancel)}</Button>
        <Button
          type="submit"
          variant="primary"
          accent
          isDisabled={!data}
          isPending={isSaving}
        >
          {isNew ? t(messages.add) : t(messages.save)}
        </Button>
      </div>
    </form>
  );
}
