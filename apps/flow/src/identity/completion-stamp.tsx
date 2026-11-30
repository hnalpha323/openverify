/**
 * The completion's one motion moment: a rubber stamp in violet ink (`--ov-stamp`, the operator's
 * primary under a theme set) with the completion's own wording and the date, landing on the page.
 * It repeats the heading, so it is hidden from assistive technology; the landing runs only for a
 * person who has not asked for reduced motion (`motion-safe:`), and otherwise the stamp is simply
 * there.
 */
import { cx } from '@openverify/ui';

export interface CompletionStampProps {
  /** The completion's heading, as the catalog words it. */
  readonly label: string;
  /** Today's date as the person's locale writes it. */
  readonly date: string;
  readonly className?: string;
}

export function CompletionStamp({ label, date, className }: CompletionStampProps) {
  return (
    <div
      aria-hidden="true"
      data-ornament="stamp"
      className={cx(
        'inline-flex max-w-[16rem] -rotate-6 flex-col items-center gap-1.5 rounded-md border-[5px] border-double border-current px-5 pt-2.5 pb-2 text-center text-(--ov-stamp) opacity-90 select-none motion-safe:animate-[ov-stamp_620ms_cubic-bezier(0.3,1.4,0.5,1)_120ms_both]',
        className,
      )}
    >
      <span className="text-[1.0625rem] leading-tight font-extrabold tracking-[0.12em] text-balance uppercase">
        {label}
      </span>
      <span className="border-t border-current pt-1 font-mono text-[0.6875rem] tracking-[0.18em] uppercase tabular-nums">
        {date}
      </span>
    </div>
  );
}
