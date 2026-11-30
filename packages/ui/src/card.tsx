import { useId, type ComponentPropsWithRef, type ReactNode } from 'react';
import { hasContent } from './aria';
import { cx } from './cx';

export interface CardProps extends Omit<ComponentPropsWithRef<'section'>, 'title'> {
  /** Heading that also names the card as a landmark region. */
  title?: ReactNode;
  /** Heading level for the title, so screens keep a correct outline. Defaults to 2. */
  headingLevel?: 1 | 2 | 3 | 4 | 5 | 6;
}

/**
 * A page title is a large, tight, heavy headline; a section title an uppercase, letter-spaced
 * micro-label (the security-printing identity).
 */
const TITLE_CLASSES = {
  page: 'mb-5 text-[1.75rem] leading-[1.1] font-extrabold tracking-[-0.01em] text-balance text-ink focus:outline-none',
  section: 'mb-4 text-xs leading-snug font-bold tracking-[0.12em] text-ink-muted uppercase',
} as const;

/**
 * A surface for grouped content: a sheet of paper with a hairline edge and no drop shadow. With a
 * title it is a named `region` landmark.
 */
export function Card({ title, headingLevel = 2, className, children, ...props }: CardProps) {
  const id = useId();
  const hasTitle = hasContent(title);
  const headingId = `${id}-title`;
  const Heading = `h${String(headingLevel)}` as `h${typeof headingLevel}`;

  return (
    <section
      aria-labelledby={hasTitle ? headingId : undefined}
      className={cx('rounded-md border border-line bg-surface p-5 sm:p-7', className)}
      {...props}
    >
      {hasTitle && (
        <Heading
          id={headingId}
          className={headingLevel === 1 ? TITLE_CLASSES.page : TITLE_CLASSES.section}
        >
          {title}
        </Heading>
      )}
      {children}
    </section>
  );
}
