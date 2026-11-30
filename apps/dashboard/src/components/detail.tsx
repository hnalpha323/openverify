import type { ReactNode } from 'react';

/** One term and its value inside a `<dl>`. */
export function Detail({
  term,
  children,
}: {
  readonly term: ReactNode;
  readonly children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="micro-label">{term}</dt>
      <dd className="text-sm break-words text-ink">{children}</dd>
    </div>
  );
}
