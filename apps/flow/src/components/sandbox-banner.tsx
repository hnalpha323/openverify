import { useTranslation } from 'react-i18next';
import { iconDirectionClass } from '../i18n/icon-direction';

/**
 * Shown on every screen of a sandbox session (C19), so testers never mistake it for a real
 * verification. A named note, not a live region: it must not interrupt a screen reader. Drawn as a
 * specimen strip (a dashed edge and a hatch in stamp ink), in the theme tokens only.
 */
export function SandboxBanner() {
  const { t } = useTranslation();

  return (
    <div
      role="note"
      aria-label={t('sandbox.label')}
      className="mb-4 flex items-stretch gap-3 overflow-hidden rounded-md border border-dashed border-control bg-surface text-sm text-ink"
    >
      {/* A specimen's hatching: decoration in stamp ink, the words carry the meaning. */}
      <svg
        aria-hidden="true"
        focusable="false"
        data-ornament="hatch"
        data-icon="ornament"
        className={`w-2.5 shrink-0 text-(--ov-stamp) ${iconDirectionClass('ornament')}`.trim()}
        preserveAspectRatio="none"
        viewBox="0 0 10 40"
      >
        <path
          d="M-6 46 16 -6M-6 34 16 -18M-6 58 16 6M-6 22 16 -30M-6 70 16 18"
          stroke="currentColor"
          strokeWidth="2.2"
        />
      </svg>
      <p className="py-3 pe-4">
        <strong className="font-bold">{t('sandbox.label')}.</strong> {t('sandbox.message')}
      </p>
    </div>
  );
}
