import { cx } from '@openverify/ui';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { GuillocheBand } from './brand/guilloche-art';
import { Microtext } from './brand/microtext';
import { LINK_CLASS } from './link-styles';

export interface Breadcrumb {
  readonly label: ReactNode;
  /**
   * Leave out for the current page (the last breadcrumb), or for a parent the operator cannot
   * open, which then shows as plain text.
   */
  readonly href?: string;
}

export interface PageHeaderProps {
  /** The page's `<h1>`. */
  readonly title: ReactNode;
  readonly description?: ReactNode;
  /** Buttons or links for the page, such as "New webhook". */
  readonly actions?: ReactNode;
  readonly breadcrumbs?: readonly Breadcrumb[];
  /**
   * `case` heads a case file (an inquiry) as a document: a surface with guilloché line-work, a
   * microtext rule and the `seal` (the verdict stamp) beside the title. `page` (the default) is a
   * plain heading over a hairline rule.
   */
  readonly kind?: 'page' | 'case';
  /** With `kind="case"`: the verdict stamp, shown at the end of the title row. */
  readonly seal?: ReactNode;
}

function Breadcrumbs({ breadcrumbs }: { readonly breadcrumbs: readonly Breadcrumb[] }) {
  return (
    <nav aria-label="Breadcrumb">
      <ol className="flex flex-wrap gap-2 text-sm text-ink-muted">
        {breadcrumbs.map((crumb, index) => (
          <li key={index} className="flex gap-2">
            {index > 0 && (
              <span aria-hidden="true" className="text-control">
                /
              </span>
            )}
            {crumb.href === undefined ? (
              <span aria-current={index === breadcrumbs.length - 1 ? 'page' : undefined}>
                {crumb.label}
              </span>
            ) : (
              <Link href={crumb.href} className={LINK_CLASS}>
                {crumb.label}
              </Link>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}

/** The top of a console page: breadcrumbs, the heading, a description and the page's actions. */
export function PageHeader({
  title,
  description,
  actions,
  breadcrumbs,
  kind = 'page',
  seal,
}: PageHeaderProps) {
  const isCase = kind === 'case';
  const hasSeal = isCase && seal !== undefined;
  return (
    <div
      data-page-header={kind}
      className={cx(
        'relative flex flex-col gap-3',
        isCase
          ? 'overflow-hidden rounded-md border border-line bg-surface px-6 pt-5'
          : 'border-b border-line pb-5',
      )}
    >
      {isCase && (
        <GuillocheBand className="absolute inset-y-0 end-0 h-full w-2/3 text-guilloche opacity-15" />
      )}
      {breadcrumbs !== undefined && breadcrumbs.length > 0 && (
        <div className="relative">
          <Breadcrumbs breadcrumbs={breadcrumbs} />
        </div>
      )}
      <div className="relative flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-1.5">
          <h1 className="text-[1.75rem] leading-tight font-extrabold tracking-[-0.01em] break-words text-ink">
            {title}
          </h1>
          {description !== undefined && <p className="text-sm text-ink-muted">{description}</p>}
        </div>
        {hasSeal && <div className="shrink-0 pe-2 pt-1">{seal}</div>}
        {!isCase && actions !== undefined && <div className="flex flex-wrap gap-3">{actions}</div>}
      </div>
      {isCase && actions !== undefined && (
        <div className="relative flex flex-wrap items-start gap-3">{actions}</div>
      )}
      {isCase && <Microtext className="relative -mx-6 mt-2" />}
    </div>
  );
}
