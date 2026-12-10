import clsx from 'clsx';
import prettybytes from 'pretty-bytes';
import type { ViewWidgetProps } from '../../../helpers/viewWidgets';
import type { NamedFile } from '../utils';

/**
 * An image. It is part of the content, not a decoration: its alternative
 * text is `alt`, or else the image's file name.
 */
export const ImageViewWidget = ({
  value,
  className,
  alt,
}: ViewWidgetProps<NamedFile> & { alt?: string }) =>
  value?.download ? (
    <span className={clsx(className, 'image', 'widget')}>
      <img
        src={value.download}
        alt={alt ?? value.filename ?? ''}
        loading="lazy"
        data-size={value.size || 0}
        data-size-fmt={prettybytes(value.size || 0)}
        data-content-type={value['content-type'] || ''}
      />
    </span>
  ) : null;
