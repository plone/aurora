import clsx from 'clsx';
import prettybytes from 'pretty-bytes';
import type { ViewWidgetProps } from '../../../helpers/viewWidgets';
import type { NamedFile } from '../utils';

/**
 * An image.
 */
export const ImageViewWidget = ({
  value,
  className,
}: ViewWidgetProps<NamedFile>) =>
  value?.download ? (
    <span className={clsx(className, 'image', 'widget')}>
      <img
        src={value.download}
        alt=""
        loading="lazy"
        data-size={value.size || 0}
        data-size-fmt={prettybytes(value.size || 0)}
        data-content-type={value['content-type'] || ''}
      />
    </span>
  ) : null;
