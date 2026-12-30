import { PuzzleIcon } from 'lucide-react';

import { useTranslation } from '../editor/plugins/i18n';

/**
 * What the editor shows for a Plone block that isn't registered, such as one
 * of an add-on that isn't installed. Its data stays in the page, so it can
 * be moved or deleted like any other block. Visitors don't see it.
 */
export function UnknownBlock({ blockType }: { blockType: string }) {
  const { t } = useTranslation();
  const title = t('plate.unknownBlock.title', {
    defaultValue: 'Unknown block: {{type}}',
    type: blockType,
  });

  return (
    <div
      role="group"
      aria-label={title}
      className={`
        flex items-start gap-3 rounded-md border border-dashed border-quanta-silver bg-quanta-snow
        p-4 text-quanta-iron
      `}
    >
      <PuzzleIcon className="mt-0.5 size-5 shrink-0" aria-hidden />
      <div>
        <p className="m-0 text-sm font-bold">{title}</p>
        <p className="m-0 text-sm">
          {t('plate.unknownBlock.hint', {
            defaultValue:
              "This site can't show this block, so visitors don't see it. Its content is kept.",
          })}
        </p>
      </div>
    </div>
  );
}
