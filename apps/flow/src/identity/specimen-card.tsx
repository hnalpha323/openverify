/**
 * The consent screen's specimen: an ID-1 card (85.60 by 53.98 mm) with the wordmark, a portrait
 * placeholder, numbered fields whose values are blank bars, a guilloché rosette, a stamp seal and an
 * MRZ. A picture of what the flow is about; it carries no data and no words to translate (field
 * numbers, as a driving licence prints them), and it is hidden from assistive technology.
 */
import { useTranslation } from 'react-i18next';
import { cx } from '@openverify/ui';
import { iconDirectionClass } from '../i18n/icon-direction';
import { BrandMark } from './brand-mark';
import { MrzRule, Rosette } from './ornaments';

/** The numbered fields and the length of each blank value. */
const FIELDS = [
  ['1.', 'w-[64%]'],
  ['2.', 'w-[48%]'],
  ['4a.', 'w-[36%]'],
  ['5.', 'w-[56%]'],
] as const;

export function SpecimenCard({ className }: { readonly className?: string }) {
  const { t } = useTranslation();

  return (
    <div
      aria-hidden="true"
      data-ornament="specimen"
      className={cx(
        'relative isolate flex aspect-[85.6/53.98] w-full flex-col justify-between overflow-hidden rounded-[3.7%/5.9%] border border-line bg-surface px-[5.5%] pt-[4.5%] pb-[3.5%] text-ink select-none',
        className,
      )}
    >
      <Rosette className="absolute -end-[16%] -top-[36%] -z-10 w-[76%] opacity-30" />
      <div className="flex items-start justify-between gap-3">
        <span className="flex items-center gap-1.5">
          <BrandMark className="size-5" />
          <span className="text-[1.0625rem] leading-none font-extrabold tracking-[-0.01em]">
            {t('app.name')}
          </span>
        </span>
        <span
          dir="ltr"
          className="rounded-sm border border-line bg-surface px-1.5 py-0.5 font-mono text-[0.5625rem] leading-none tracking-[0.16em] text-ink-muted"
        >
          OVF
        </span>
      </div>
      <div className="flex items-center gap-[5%]">
        <div className="grid aspect-[35/45] w-[21%] shrink-0 place-items-center rounded-sm border border-dashed border-control bg-canvas text-control">
          <svg
            data-icon="ornament"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.3"
            strokeLinecap="round"
            className={cx('w-[62%]', iconDirectionClass('ornament'))}
          >
            <circle cx="12" cy="9" r="4" />
            <path d="M4.5 20.5c1.4-3.3 4.2-5 7.5-5s6.1 1.7 7.5 5" />
          </svg>
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-[0.55rem]">
          {FIELDS.map(([number, width]) => (
            <div key={number} className="flex items-center gap-2">
              <span
                dir="ltr"
                className="w-6 shrink-0 font-mono text-[0.5625rem] leading-none tracking-[0.08em] text-ink-muted"
              >
                {number}
              </span>
              <span className={cx('h-[0.4rem] rounded-full bg-control/30', width)} />
            </div>
          ))}
        </div>
      </div>
      <MrzRule className="text-[0.5625rem] leading-[1.4] tracking-[0.2em]" />
      <svg
        data-icon="ornament"
        viewBox="-50 -50 100 100"
        fill="none"
        stroke="currentColor"
        className={cx(
          'absolute end-[6%] top-[40%] w-[19%] -rotate-12 text-(--ov-stamp) opacity-75',
          iconDirectionClass('ornament'),
        )}
      >
        <circle r="46" strokeWidth="3.5" />
        <circle r="37" strokeWidth="1.2" />
        <path
          d="m0-22 6.2 12.6 13.9 2-10 9.8 2.4 13.8L0 9.7-12.5 16.2l2.4-13.8-10-9.8 13.9-2Z"
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}
