import clsx from 'clsx';
import prettybytes from 'pretty-bytes';
import type { ViewWidgetProps } from '../../../helpers/viewWidgets';
import { WidgetLink, renderText } from '../utils';
import type { NamedFile } from '../utils';

/**
 * A file, as a link to download it, with its name.
 */
export const FileViewWidget = ({
  value,
  children,
  className,
}: ViewWidgetProps<NamedFile>) => {
  if (!value?.download) return null;
  const filename = value.filename || value.download;
  const contentType = value['content-type'] || '';
  const size = value.size || 0;
  return (
    <WidgetLink
      href={value.download}
      // Downloads the file, instead of opening the URL in the app.
      download={value.filename || true}
      title={contentType || filename}
      className={clsx(className, 'file', 'widget')}
      data-size={size}
      data-size-fmt={prettybytes(size)}
      data-content-type={contentType}
    >
      {renderText(children, filename)}
    </WidgetLink>
  );
};
