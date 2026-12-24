import {
  createContext,
  useContext,
  type ComponentProps,
  type ReactNode,
} from 'react';
import { KEYS, type Descendant, type TElement } from 'platejs';
import {
  createPlatePlugin,
  PlateLeaf,
  type PlateLeafProps,
} from 'platejs/react';
import { cn } from '../../lib/utils';
import {
  getDiffOperation,
  type DiffOperation,
  type DiffSide,
} from './compute-diff';

/** What an app says about a node that changed. */
export type DiffDescription = {
  /** For example, "Added". */
  title: string;
  /** What the node is, for example "Heading 2". */
  name?: string;
  /** The properties that changed, with their values as text. */
  properties?: { label: string; from: string; to: string }[];
};

export type DescribeDiff = (
  node: Descendant,
  operation: DiffOperation,
) => DiffDescription;

export const DiffContext = createContext<{
  describe: DescribeDiff;
  /** The version shown. Not set when both are shown in one document. */
  side?: DiffSide;
}>({ describe: (_node, { type }) => ({ title: type }) });

/** They have to be direct children of their parents, without a wrapper. */
const UNWRAPPABLE_TYPES: string[] = [
  KEYS.tr,
  KEYS.td,
  KEYS.th,
  KEYS.column,
  KEYS.codeLine,
];

const TEXT_STYLES = {
  insert: 'bg-quanta-mint text-quanta-turtle no-underline',
  delete: 'bg-quanta-flamingo text-quanta-wine line-through',
  update:
    'bg-quanta-sky text-inherit underline decoration-quanta-royal decoration-dotted',
};

const BLOCK_STYLES = {
  insert: 'border-quanta-turtle bg-quanta-mint/30',
  delete: 'border-quanta-wine bg-quanta-flamingo/30',
  update: 'border-quanta-sapphire bg-quanta-arctic/50',
};

const TITLE_STYLES = {
  insert: 'text-quanta-turtle',
  delete: 'text-quanta-wine',
  update: 'text-quanta-sapphire',
};

function PropertyChanges({
  properties = [],
}: Pick<DiffDescription, 'properties'>) {
  const { side } = useContext(DiffContext);
  return properties.map(({ label, from, to }, index) => (
    <span key={label}>
      {index > 0 && ', '}
      {label}: {side !== 'compare' && from}
      {!side && ' → '}
      {side !== 'base' && to}
    </span>
  ));
}

const asText = ({ title, properties = [] }: DiffDescription) =>
  [title, properties.map(({ label, from, to }) => `${label}: ${from} → ${to}`)]
    .flat()
    .join(', ');

const LEAF_TAGS = { insert: 'ins', delete: 'del', update: 'mark' } as const;

function DiffLeaf({ children, ...props }: PlateLeafProps) {
  const { describe } = useContext(DiffContext);
  const operation = getDiffOperation(props.leaf);
  if (!operation) return <PlateLeaf {...props}>{children}</PlateLeaf>;
  const text = asText(describe(props.leaf, operation));
  return (
    <PlateLeaf
      {...props}
      as={LEAF_TAGS[operation.type] as ComponentProps<typeof PlateLeaf>['as']}
      attributes={{ ...props.attributes, title: text } as any}
      className={cn(
        'rounded-sm box-decoration-clone px-0.5',
        TEXT_STYLES[operation.type],
      )}
    >
      <span className="sr-only">{text}: </span>
      {children}
    </PlateLeaf>
  );
}

function DiffElement({
  element,
  operation,
  isInline,
  children,
}: {
  element: TElement;
  operation: DiffOperation;
  isInline: boolean;
  children: ReactNode;
}) {
  const { describe } = useContext(DiffContext);
  const { title, name, properties } = describe(element, operation);
  const { type } = operation;

  if (isInline) {
    return (
      <span
        className={cn(
          'rounded-sm box-decoration-clone px-0.5',
          TEXT_STYLES[type],
        )}
      >
        <span className="sr-only">{title}: </span>
        {children}
        {properties && properties.length > 0 && (
          <span className="ms-1 text-xs wrap-anywhere">
            (<PropertyChanges properties={properties} />)
          </span>
        )}
      </span>
    );
  }
  return (
    <div
      className={cn(
        // The gap after the block goes below the frame, and not into it.
        `
          mb-5! rounded-sm border-s-4 px-3! py-2!
          [&>.block]:pb-0!
        `,
        BLOCK_STYLES[type],
      )}
    >
      <p className="m-0 mb-1 text-xs leading-4 wrap-anywhere text-quanta-iron">
        <strong className={cn('font-semibold', TITLE_STYLES[type])}>
          {title}
        </strong>
        {name && ` · ${name}`}
        {properties && properties.length > 0 && ' · '}
        <PropertyChanges properties={properties} />
      </p>
      {children}
    </div>
  );
}

/** Shows the changes that `diffValues` found, in a renderer. */
export const DiffPlugin = createPlatePlugin({
  key: 'diff',
  node: { isLeaf: true },
  inject: {
    isBlock: true,
    targetPlugins: UNWRAPPABLE_TYPES,
    nodeProps: {
      nodeKey: 'diffOperation',
      transformClassName: ({ nodeValue }) =>
        nodeValue
          ? cn(
              'outline-2 -outline-offset-2 outline-current/20',
              BLOCK_STYLES[(nodeValue as DiffOperation).type],
            )
          : undefined,
    },
  },
  render: {
    node: DiffLeaf,
    aboveNodes:
      () =>
      ({ children, editor, element }) => {
        const operation = getDiffOperation(element);
        if (!operation || UNWRAPPABLE_TYPES.includes(element.type)) {
          return children;
        }
        return (
          <DiffElement
            element={element}
            operation={operation}
            isInline={editor.api.isInline(element)}
          >
            {children}
          </DiffElement>
        );
      },
  },
});
