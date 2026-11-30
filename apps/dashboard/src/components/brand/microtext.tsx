import { cx } from '@openverify/ui';

const LINE_ONE = `I<OVF${'<'.repeat(14)}0${'<'.repeat(14)}OPENVERIFY${'<'.repeat(14)}0${'<'.repeat(20)}`;
const LINE_TWO = `${'0'.repeat(7)}${'<'.repeat(13)}REVIEW<COPY${'<'.repeat(16)}0${'<'.repeat(28)}`;

/**
 * Two lines of MRZ-like filler for a document-like rule, long enough to cross a wide screen.
 * Never data: the same characters everywhere.
 */
export const MICROTEXT_LINES = [LINE_ONE.repeat(5), LINE_TWO.repeat(5)] as const;

/**
 * The microtext rule: the stylesheet draws it from a data attribute (`.ov-microtext` in
 * `globals.css`), so the page holds no text for it and assistive tech skips it.
 */
export function Microtext({ className }: { readonly className?: string }) {
  return (
    <div
      data-decoration="microtext"
      aria-hidden="true"
      data-mrz={MICROTEXT_LINES.join('\n')}
      className={cx('ov-microtext', className)}
    />
  );
}
