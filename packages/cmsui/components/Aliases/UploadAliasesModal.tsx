import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FileTrigger } from 'react-aria-components';
import { Button, DropZone, Heading, ModalSheet, Text } from '@plone/quanta';
import { UploadIcon } from '@plone/icons';
import type { CsvError } from './types';

export type UploadAliasesModalProps = {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  onUpload: (file: File) => void;
  isPending?: boolean;
  error?: string;
  csvErrors?: CsvError[];
};

const isCsv = (file: File) =>
  file.type === 'text/csv' || file.name.toLowerCase().endsWith('.csv');

export function UploadAliasesModal({
  isOpen,
  onOpenChange,
  onUpload,
  isPending = false,
  error,
  csvErrors = [],
}: UploadAliasesModalProps) {
  const { t } = useTranslation();
  const [file, setFile] = useState<File | null>(null);

  const selectFile = (files: File[]) => {
    const csv = files.find(isCsv);
    if (csv) setFile(csv);
  };

  return (
    <ModalSheet
      isOpen={isOpen}
      onOpenChange={(open) => {
        if (!open) setFile(null);
        onOpenChange(open);
      }}
      className="[--modal-max-width:640px]"
    >
      <Heading slot="title" className="mb-4 text-xl font-bold">
        {t('cmsui.urlManagement.bulkUpload')}
      </Heading>
      <div className="flex flex-col gap-4 text-sm text-quanta-iron">
        <p>{t('cmsui.urlManagement.bulkUploadHelp')}</p>
        <div>
          <p className="font-semibold">{t('cmsui.urlManagement.example')}</p>
          <pre className="mt-1 overflow-x-auto rounded-md bg-quanta-snow p-3 text-xs">
            <code>
              /old-home-page.asp,/front-page,2019/01/27 10:42:59 GMT+1,true
              {'\n'}
              /people/JoeT,/Users/joe-thurston,2018-12-31,false
            </code>
          </pre>
        </div>

        <DropZone
          onDrop={async (event) => {
            const files = await Promise.all(
              event.items.flatMap((item) =>
                item.kind === 'file' ? [item.getFile()] : [],
              ),
            );
            selectFile(files);
          }}
          className="flex flex-col items-center gap-2 p-6 text-center"
        >
          <UploadIcon
            aria-hidden="true"
            className="size-8 text-quanta-pigeon"
          />
          <Text slot="label" className="text-sm">
            {file ? file.name : t('cmsui.urlManagement.dropCsv')}
          </Text>
          <FileTrigger
            acceptedFileTypes={['text/csv', '.csv']}
            onSelect={(fileList) => {
              if (fileList) selectFile([...fileList]);
            }}
          >
            <Button variant="neutral" size="S">
              {t('cmsui.urlManagement.chooseCsv')}
            </Button>
          </FileTrigger>
        </DropZone>

        {(error || csvErrors.length > 0) && (
          <div
            role="alert"
            className="rounded-md border border-quanta-candy p-3 text-quanta-candy"
          >
            {error && <p className="font-semibold">{error}</p>}
            {csvErrors.length > 0 && (
              <ul className="mt-2 flex flex-col gap-1 font-mono text-xs">
                {csvErrors.map((csvError) => (
                  <li key={csvError.line_number}>
                    {t('cmsui.urlManagement.csvError', {
                      line: csvError.line_number,
                      content: csvError.line,
                      message: csvError.message,
                      interpolation: { escapeValue: false },
                    })}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
      <div className="mt-6 flex justify-end gap-2">
        <Button variant="neutral" onPress={() => onOpenChange(false)}>
          {t('cmsui.cancel')}
        </Button>
        <Button
          variant="primary"
          accent
          isDisabled={!file}
          isPending={isPending}
          onPress={() => file && onUpload(file)}
        >
          {t('cmsui.urlManagement.upload')}
        </Button>
      </div>
    </ModalSheet>
  );
}
