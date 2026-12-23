import type { ComponentType, ReactNode } from 'react';

type BlockPlaceholderProps = {
  /** The block's `@type`, the prefix of the classnames. */
  block: string;
  icon: ComponentType<{ className?: string; 'aria-hidden'?: boolean }>;
  /** The accessible name of the group. */
  label: string;
  title: string;
  hint: string;
  /** What fills the block, such as a URL field. */
  children?: ReactNode;
};

/**
 * The empty state of a block in the editor: its icon in a badge, a title,
 * the control that fills it and a hint, in the color family of the block.
 * The styles are in `styles/content.css`, by `block-<type>__placeholder`.
 */
const BlockPlaceholder = (props: BlockPlaceholderProps) => {
  const { block, icon: Icon, label, title, hint, children } = props;
  const placeholder = `block-${block}__placeholder`;
  const part = (name: string) => `${placeholder}-${name}`;

  return (
    <div className={placeholder} role="group" aria-label={label}>
      <div className={part('badge')}>
        <Icon className={part('icon')} aria-hidden />
      </div>
      <p className={part('title')}>{title}</p>
      {children ? <div className={part('actions')}>{children}</div> : null}
      <p className={part('text')}>{hint}</p>
    </div>
  );
};

export default BlockPlaceholder;
