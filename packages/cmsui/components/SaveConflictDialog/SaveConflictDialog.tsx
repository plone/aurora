import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Heading, Link, ModalSheet } from '@plone/quanta';
import type { SaveConflict } from '../../helpers/saveConflict';
import { useFormatDate } from '../History/useFormatDate';

export interface SaveConflictDialogProps {
  /** What is known about the other changes, or `null` to close the dialog. */
  conflict: SaveConflict | null;
  onSaveAnyway: () => void;
  onCancel: () => void;
}

/** Asks before a save replaces changes that are newer than the form. */
export default function SaveConflictDialog({
  conflict,
  onSaveAnyway,
  onCancel,
}: SaveConflictDialogProps) {
  const { t } = useTranslation();
  const formatDate = useFormatDate();
  // The dialog keeps its text while it closes.
  const [shown, setShown] = useState(conflict);
  if (conflict && conflict !== shown) setShown(conflict);

  return (
    <ModalSheet
      isOpen={conflict !== null}
      onOpenChange={(isOpen) => {
        if (!isOpen) onCancel();
      }}
      className="[--modal-max-width:520px]"
    >
      <Heading slot="title" className="mb-2 text-xl font-bold">
        {t('cmsui.saveConflict.title')}
      </Heading>
      <div className="flex flex-col gap-3 text-sm wrap-break-word text-quanta-iron">
        {shown?.name && shown.date && (
          <p>
            {t('cmsui.saveConflict.lastSaved', {
              name: shown.name,
              date: formatDate(shown.date),
              interpolation: { escapeValue: false },
            })}
          </p>
        )}
        <p>{t('cmsui.saveConflict.description')}</p>
        {shown?.changesPath && (
          <p>
            <Link href={shown.changesPath} target="_blank">
              {t('cmsui.saveConflict.review')}
            </Link>
          </p>
        )}
      </div>
      <div className="mt-6 flex flex-wrap justify-end gap-2">
        <Button variant="neutral" onPress={onCancel}>
          {t('cmsui.saveConflict.keepEditing')}
        </Button>
        <Button variant="destructive" accent onPress={onSaveAnyway}>
          {t('cmsui.saveConflict.saveAnyway')}
        </Button>
      </div>
    </ModalSheet>
  );
}
