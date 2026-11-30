import type { ReactNode } from 'react';

/**
 * A titled section of a detail page: a region named by its heading, ruled off like a section of
 * a document, with an optional lead.
 */
export function PageSection({
  id,
  title,
  description,
  children,
}: {
  readonly id: string;
  readonly title: string;
  readonly description?: string;
  readonly children: ReactNode;
}) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <div className="flex items-center gap-3">
          <h2 id={id} className="min-w-0 text-lg font-bold tracking-[-0.005em] break-words">
            {title}
          </h2>
          <span data-decoration="rule" aria-hidden="true" className="h-px flex-1 bg-line" />
        </div>
        {description !== undefined && (
          <p className="max-w-3xl text-sm text-ink-muted">{description}</p>
        )}
      </div>
      {children}
    </section>
  );
}
