/**
 * OpenVerify's mark: an ID-1 card with its portrait and two lines, drawn in the theme's primary (so a
 * branded flow without a logo shows it in the operator's colour). Decorative: the wordmark beside it
 * names the product.
 */
import { cx } from '@openverify/ui';
import { iconDirectionClass } from '../i18n/icon-direction';

export function BrandMark({ className }: { readonly className?: string }) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      data-ornament="brand-mark"
      data-icon="logo"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cx('shrink-0 text-primary', iconDirectionClass('logo'), className)}
    >
      <rect x="2.75" y="5.25" width="18.5" height="13.5" rx="2" />
      <circle cx="8.6" cy="11" r="2.1" />
      <path d="M5.9 15.6c.6-1.2 1.6-1.8 2.7-1.8s2.1.6 2.7 1.8M14 10h4.3M14 13.25h3" />
    </svg>
  );
}
