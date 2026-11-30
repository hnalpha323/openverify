import type { ReactNode } from 'react';
import { Rosette } from './brand/guilloche-art';

export interface EmptyStateProps {
  /** What is missing, such as "No webhooks yet". */
  readonly title: string;
  /** Why, or what it is for. */
  readonly children?: ReactNode;
  /** What to do about it, such as a link to create one. */
  readonly action?: ReactNode;
  readonly headingLevel?: 2 | 3;
}

/**
 * A list or section with nothing in it yet (C23: every page has an empty state): a dashed blank
 * with a faint guilloché rosette in its corner.
 */
export function EmptyState({ title, children, action, headingLevel = 2 }: EmptyStateProps) {
  const Heading = headingLevel === 2 ? 'h2' : 'h3';
  return (
    <div className="relative flex flex-col items-start gap-2 overflow-hidden rounded-md border border-dashed border-control/60 bg-surface p-8">
      <Rosette className="absolute -end-10 -top-10 size-44 text-guilloche opacity-15" />
      <Heading className="relative text-base font-bold text-ink">{title}</Heading>
      {children !== undefined && <p className="relative text-sm text-ink-muted">{children}</p>}
      {action}
    </div>
  );
}
