import type { ComponentPropsWithRef, ReactNode } from 'react';
import { hasContent } from './aria';
import { cx } from './cx';

export type AlertTone = 'info' | 'success' | 'warning' | 'error';

export interface AlertProps extends Omit<ComponentPropsWithRef<'div'>, 'title'> {
  /** Defaults to `info`. Errors and warnings interrupt (`role="alert"`); the rest wait (`status`). */
  tone?: AlertTone;
  title?: ReactNode;
}

/**
 * Each tone's live-region role, the colour of its edge and glyph, and the glyph. Every colour is one
 * of the twelve theme tokens, so an operator's theme and the dark palette restyle alerts too; the
 * text stays `ink` on `surface`, so it keeps the contrast the gate proves. The glyph is a second cue
 * beside the colour, and the words carry the meaning.
 */
const TONES: Record<
  AlertTone,
  { readonly role: 'alert' | 'status'; readonly accent: string; readonly glyph: ReactNode }
> = {
  info: {
    role: 'status',
    accent: 'border-s-primary [&>svg]:text-primary',
    glyph: (
      <>
        <circle cx="10" cy="10" r="7.25" />
        <path d="M10 9v4.75M10 6.4v.1" />
      </>
    ),
  },
  success: {
    role: 'status',
    accent: 'border-s-primary [&>svg]:text-primary',
    glyph: (
      <>
        <circle cx="10" cy="10" r="7.25" />
        <path d="m6.75 10.25 2.25 2.25 4.25-4.5" />
      </>
    ),
  },
  warning: {
    role: 'alert',
    accent: 'border-s-ink [&>svg]:text-ink',
    glyph: (
      <>
        <path d="M10 3.25 17.5 16.5h-15Z" />
        <path d="M10 8.5v3.75M10 14.4v.1" />
      </>
    ),
  },
  error: {
    role: 'alert',
    accent: 'border-s-danger [&>svg]:text-danger',
    glyph: (
      <>
        <path d="M7 2.75h6L17.25 7v6L13 17.25H7L2.75 13V7Z" />
        <path d="m7.75 7.75 4.5 4.5m0-4.5-4.5 4.5" />
      </>
    ),
  },
};

/** A message in a live region, so screen readers announce it when it appears. */
export function Alert({ tone = 'info', title, className, children, ...props }: AlertProps) {
  const { role, accent, glyph } = TONES[tone];

  return (
    <div
      role={role}
      data-tone={tone}
      className={cx(
        'flex items-start gap-3 rounded-md border border-s-[3px] border-line bg-surface p-4 text-sm text-ink',
        accent,
        className,
      )}
      {...props}
    >
      <svg
        aria-hidden="true"
        focusable="false"
        data-glyph={tone}
        viewBox="0 0 20 20"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="mt-px size-5 shrink-0"
      >
        {glyph}
      </svg>
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        {hasContent(title) && <p className="font-semibold">{title}</p>}
        <div>{children}</div>
      </div>
    </div>
  );
}
