/**
 * The security-printing ornaments: a guilloché band and rosette, the MRZ rule and a viewfinder's
 * corner marks. All are decoration: `aria-hidden`, never focusable, drawn in the decorative accents
 * (`--ov-*`, which follow an operator's primary under a theme set) or the theme tokens.
 */
import { cx } from '@openverify/ui';
import { iconDirectionClass } from '../i18n/icon-direction';
import { guillocheBand, guillocheRosette, mrzRule } from './ornament-paths';

const BAND_WIDTH = 400;
const BAND_HEIGHT = 96;
const BAND = guillocheBand({ width: BAND_WIDTH, height: BAND_HEIGHT, strands: 14 });
const ROSETTE = guillocheRosette({ radius: 100, rings: [{ copies: 10 }, { copies: 7 }] });
const MRZ = mrzRule();

interface OrnamentProps {
  readonly className?: string;
}

/** Interlaced strands stretched across their box: the header's band. */
export function GuillocheBand({ className }: OrnamentProps) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      data-ornament="guilloche-band"
      data-icon="ornament"
      viewBox={`0 0 ${String(BAND_WIDTH)} ${String(BAND_HEIGHT)}`}
      preserveAspectRatio="none"
      className={cx(
        'pointer-events-none text-(--ov-guilloche)',
        iconDirectionClass('ornament'),
        className,
      )}
    >
      <path
        d={BAND}
        fill="none"
        stroke="currentColor"
        strokeWidth="0.6"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

/** A guilloché rosette, square: the specimen card's seal of line-work. */
export function Rosette({ className }: OrnamentProps) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      data-ornament="rosette"
      data-icon="ornament"
      viewBox="-100 -100 200 200"
      className={cx(
        'pointer-events-none text-(--ov-guilloche)',
        iconDirectionClass('ornament'),
        className,
      )}
    >
      <path d={ROSETTE} fill="none" stroke="currentColor" strokeWidth="0.3" />
    </svg>
  );
}

/**
 * Two lines of machine-readable-zone filler: a document's footer. Left to right in every language,
 * as a machine-readable zone always is, and cut by its box rather than wrapped.
 */
export function MrzRule({ className }: OrnamentProps) {
  return (
    <div
      aria-hidden="true"
      dir="ltr"
      data-ornament="mrz"
      className={cx(
        'overflow-hidden font-mono text-[0.6875rem] leading-[1.45] tracking-[0.18em] whitespace-pre text-ink-muted select-none',
        className,
      )}
    >
      <span className="block">{MRZ[0]}</span>
      <span className="block">{MRZ[1]}</span>
    </div>
  );
}

/** Four L-shaped marks at the corners of their box, like a camera's framing reticle. */
export function CornerMarks({ className }: OrnamentProps) {
  const mark = 'absolute size-[14%] min-h-4 min-w-4 max-h-7 max-w-7 border-current';
  return (
    <div
      aria-hidden="true"
      data-ornament="corners"
      className={cx('pointer-events-none absolute', className)}
    >
      <span className={cx(mark, 'start-0 top-0 rounded-ss-md border-s-[3px] border-t-[3px]')} />
      <span className={cx(mark, 'end-0 top-0 rounded-se-md border-e-[3px] border-t-[3px]')} />
      <span className={cx(mark, 'start-0 bottom-0 rounded-es-md border-s-[3px] border-b-[3px]')} />
      <span className={cx(mark, 'end-0 bottom-0 rounded-ee-md border-e-[3px] border-b-[3px]')} />
    </div>
  );
}
