import type { EnvironmentKind } from '@openverify/contracts';
import { cx } from '@openverify/ui';

const BANNERS: Record<EnvironmentKind, { label: string; note: string; className: string }> = {
  sandbox: {
    label: 'Sandbox',
    note: 'Test data only. Nothing here reaches production.',
    className: 'border-amber-400 bg-amber-100 text-amber-950',
  },
  production: {
    label: 'Production',
    note: 'Live data.',
    className: 'border-ink bg-ink text-surface',
  },
};

/**
 * Names the session's environment on every console page (C21): amber with hatched tape for the
 * sandbox, a solid ink bar for production, so the two never look alike. The words carry the
 * meaning; the tape is decorative. A status region, so a switch is announced.
 */
export function EnvironmentBanner({ kind }: { readonly kind: EnvironmentKind }) {
  const banner = BANNERS[kind];
  return (
    <div
      role="status"
      aria-label="Environment"
      data-environment={kind}
      className={cx('relative border-b px-6 py-1 text-sm', banner.className)}
    >
      {kind === 'sandbox' && (
        <span
          data-decoration="sandbox-tape"
          aria-hidden="true"
          className="ov-hatch absolute inset-y-0 start-0 w-3 border-e border-amber-400"
        />
      )}
      <p className="flex flex-wrap items-baseline gap-x-3">
        <strong className="text-xs font-bold tracking-[0.14em] uppercase">{banner.label}</strong>
        <span>{banner.note}</span>
      </p>
    </div>
  );
}
