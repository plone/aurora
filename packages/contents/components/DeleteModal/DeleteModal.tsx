import { useEffect } from 'react';
import { useFetcher } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Button, Heading, ModalSheet } from '@plone/quanta';
import { BinIcon } from '@plone/icons';
import CloseSVG from '@plone/icons/svg/close.svg?react';
import BinSVG from '@plone/icons/svg/bin.svg?react';
import { type ToastItem } from '@plone/layout/config/toast';
import { useContentsContext } from '../../providers/contents';

type DeleteError = {
  __error: { status: number; data: { type: string; message?: string } };
};

type DeleteResult = {
  ok: Array<{ title: string }>;
  errors: Array<DeleteError>;
};

export default function DeleteModal() {
  const { t } = useTranslation();
  const fetcher = useFetcher<DeleteResult>();
  const {
    showDelete,
    setShowDelete,
    itemsToDelete,
    setItemsToDelete,
    setSelected,
    showToast,
  } = useContentsContext();

  useEffect(() => {
    if (fetcher.state === 'submitting' || fetcher.state == 'loading') {
      // TODO: handle loading state, show something like a dimmer while operation is in progress
    } else if (fetcher.state == 'idle') {
      // La richiesta è terminata.
      const data = fetcher.data;

      if (data?.ok?.length) {
        const toast: ToastItem = {
          title: t('contents.actions.deleted', {
            count: data.ok.length,
            title: data.ok[0].title,
          }),
          icon: <BinIcon />,
        };

        showToast(toast);
      }
      if (data?.errors?.length) {
        data.errors.forEach((e) => {
          const toast: ToastItem = {
            title: `${t('contents.error')} ${e.__error.status} - ${e.__error.data.type}`,
            description: e.__error.data?.message,
            icon: <BinIcon />,
            className: 'error',
          };
          showToast(toast);
        });
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fetcher.state]);

  if (!showDelete) return null;

  // Cancelling keeps the selection, so the user can pick another action
  // for the same items.
  const close = () => {
    setItemsToDelete(new Set());
    setShowDelete(false);
  };

  const submitDelete = async () => {
    const items: any[] = [...itemsToDelete];
    await fetcher.submit(
      {
        action: 'delete',
        paths: [...itemsToDelete].map((i) => i['@id']),
        items,
      },
      {
        method: 'DELETE',
        encType: 'application/json',
        action: '/@@contents/@delete',
      },
    );
    setSelected('none');
    close();
  };

  //TODO: check linkintegrity
  return (
    <ModalSheet
      isOpen={showDelete}
      onOpenChange={setShowDelete}
      className="[--modal-max-width:360px]"
    >
      <Heading
        slot="title"
        className="react-aria-Heading mb-1 text-center text-xl font-bold"
      >
        {itemsToDelete.size > 1
          ? t('contents.modal_delete.multi.title', {
              n: itemsToDelete.size,
            })
          : t('contents.modal_delete.single.title', {
              item: [...itemsToDelete][0].title,
            })}
      </Heading>

      <p className="text-center text-sm">
        {t('contents.modal_delete.description')}
      </p>
      <div className="mt-8 flex justify-center gap-3">
        <Button
          className="react-aria-Button close"
          onPress={close}
          aria-label={t('contents.modal.close')}
          accent={true}
          size="L"
        >
          <CloseSVG />
        </Button>
        <Button
          className="react-aria-Button delete"
          onPress={submitDelete}
          aria-label={t('contents.modal_delete.confirm')}
          variant="destructive"
          accent={true}
          size="L"
        >
          <BinSVG />
        </Button>
      </div>
    </ModalSheet>
  );
}
