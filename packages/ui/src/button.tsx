import type { ComponentPropsWithRef } from 'react';
import { cx } from './cx';

export type ButtonVariant = 'primary' | 'secondary' | 'danger';

export interface ButtonProps extends ComponentPropsWithRef<'button'> {
  /** Visual emphasis. Defaults to `primary`. */
  variant?: ButtonVariant;
}

// min-h-11 keeps a 44px touch target. The security-printing identity: squarer corners (the theme's
// radius scale still applies), a firm weight and a press that settles by a pixel; the transform is
// motion, so it is off under `prefers-reduced-motion`.
const BASE =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-md border px-5 py-2 text-[0.9375rem] leading-tight font-semibold tracking-[0.005em] transition-[background-color,border-color,color,transform] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus enabled:active:translate-y-px disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none motion-reduce:enabled:active:translate-y-0';

const VARIANTS: Record<ButtonVariant, string> = {
  primary:
    'border-primary bg-primary text-on-primary enabled:hover:border-primary-hover enabled:hover:bg-primary-hover',
  // `control`, not the decorative `line`: the edge of a button on paper reads at 3:1 or more.
  secondary: 'border-control bg-surface text-ink enabled:hover:bg-canvas',
  danger:
    'border-danger bg-danger text-on-primary enabled:hover:border-danger-hover enabled:hover:bg-danger-hover',
};

/** A native button that defaults to `type="button"` so it never submits a form by accident. */
export function Button({ variant = 'primary', type = 'button', className, ...props }: ButtonProps) {
  return (
    <button
      type={type}
      data-variant={variant}
      className={cx(BASE, VARIANTS[variant], className)}
      {...props}
    />
  );
}
