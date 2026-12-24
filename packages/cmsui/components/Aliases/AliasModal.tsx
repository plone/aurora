import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Heading, ModalSheet, TextField } from '@plone/quanta';
import { isTarget } from './types';

export type AliasModalValues = { path: string; target: string };

export type AliasModalProps = {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  alias?: AliasModalValues;
  onSubmit: (values: AliasModalValues) => void;
  isPending?: boolean;
  error?: string;
};

export function AliasModal({
  isOpen,
  onOpenChange,
  alias,
  onSubmit,
  isPending = false,
  error,
}: AliasModalProps) {
  const { t } = useTranslation();

  return (
    <ModalSheet
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      className="[--modal-max-width:560px]"
    >
      <Heading slot="title" className="mb-4 text-xl font-bold">
        {alias
          ? t('cmsui.urlManagement.editAliasTitle')
          : t('cmsui.urlManagement.addAliasTitle')}
      </Heading>
      <AliasForm
        alias={alias}
        onSubmit={onSubmit}
        onCancel={() => onOpenChange(false)}
        isPending={isPending}
        error={error}
      />
    </ModalSheet>
  );
}

function AliasForm({
  alias,
  onSubmit,
  onCancel,
  isPending,
  error,
}: {
  alias?: AliasModalValues;
  onSubmit: (values: AliasModalValues) => void;
  onCancel: () => void;
  isPending: boolean;
  error?: string;
}) {
  const { t } = useTranslation();
  const [path, setPath] = useState(alias?.path ?? '');
  const [target, setTarget] = useState(alias?.target ?? '');

  const validatePath = (value: string) =>
    value && !value.startsWith('/')
      ? t('cmsui.urlManagement.pathMustStartWithSlash')
      : null;
  const validateTarget = (value: string) =>
    value && !isTarget(value.trim())
      ? t('cmsui.urlManagement.targetInvalid')
      : null;

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onSubmit({ path: path.trim(), target: target.trim() });
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-5">
      <TextField
        label={t('cmsui.urlManagement.aliasPath')}
        description={t('cmsui.urlManagement.aliasPathHelp')}
        placeholder="/example"
        value={path}
        onChange={setPath}
        validate={validatePath}
        validationBehavior="native"
        isRequired
        autoFocus
      />
      <TextField
        label={t('cmsui.urlManagement.targetPath')}
        description={t('cmsui.urlManagement.targetPathHelp')}
        placeholder="/example"
        value={target}
        onChange={setTarget}
        validate={validateTarget}
        validationBehavior="native"
        isRequired
      />
      {error && (
        <p role="alert" className="text-sm text-quanta-candy">
          {error}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <Button variant="neutral" onPress={onCancel}>
          {t('cmsui.cancel')}
        </Button>
        <Button type="submit" variant="primary" accent isPending={isPending}>
          {t('cmsui.save')}
        </Button>
      </div>
    </form>
  );
}
