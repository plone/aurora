import EditorBreadcrumbs, {
  type EditorBreadcrumb,
} from '../ContentForm/EditorBreadcrumbs';

/** The header that the history views share. */
export function HistoryHeader({
  title,
  description,
  breadcrumbs = [],
}: {
  title: string;
  description: string;
  breadcrumbs?: EditorBreadcrumb[];
}) {
  return (
    <header className="flex flex-col gap-3">
      {breadcrumbs.length > 0 && <EditorBreadcrumbs items={breadcrumbs} />}
      <div className="flex flex-col gap-1">
        <h1
          className={`
            documentFirstHeading text-[28px] leading-[34px] font-bold wrap-break-word
            text-quanta-denim
          `}
        >
          {title}
        </h1>
        <p className="max-w-prose text-sm text-quanta-iron">{description}</p>
      </div>
    </header>
  );
}
