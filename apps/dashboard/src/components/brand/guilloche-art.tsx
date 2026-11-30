import { cx } from '@openverify/ui';
import { guillocheBand, rosette } from './guilloche';

// Drawn once per module: the shapes never change, only the box they are scaled into.
const BAND = { width: 640, height: 56 } as const;
const BAND_PATHS = guillocheBand({ ...BAND, lines: 14 });
const ROSETTE_SIZE = 64;
const ROSETTE_PATHS = rosette({ size: ROSETTE_SIZE, loops: 12 });
const MARK_SIZE = 28;
const MARK_PATHS = rosette({ size: MARK_SIZE, loops: 4, samples: 140 });

/**
 * A guilloché band stretched over its box (`preserveAspectRatio="none"`): decoration only, hidden
 * from assistive tech. Its strokes take the current colour, so a token class decides the ink.
 */
export function GuillocheBand({ className }: { readonly className?: string }) {
  return (
    <svg
      data-decoration="guilloche-band"
      aria-hidden="true"
      focusable="false"
      viewBox={`0 0 ${String(BAND.width)} ${String(BAND.height)}`}
      preserveAspectRatio="none"
      className={cx('pointer-events-none block', className)}
    >
      {BAND_PATHS.map((path, index) => (
        <path
          key={index}
          d={path}
          fill="none"
          stroke="currentColor"
          strokeWidth="0.6"
          vectorEffect="non-scaling-stroke"
          opacity={String(0.35 + (0.65 * index) / BAND_PATHS.length)}
        />
      ))}
    </svg>
  );
}

/** A guilloché rosette (the sign-in card's corner, an empty state): decoration only. */
export function Rosette({ className }: { readonly className?: string }) {
  return (
    <svg
      data-decoration="rosette"
      aria-hidden="true"
      focusable="false"
      viewBox={`0 0 ${String(ROSETTE_SIZE)} ${String(ROSETTE_SIZE)}`}
      className={cx('pointer-events-none block', className)}
    >
      {ROSETTE_PATHS.map((path, index) => (
        <path
          key={index}
          d={path}
          fill="none"
          stroke="currentColor"
          strokeWidth="0.6"
          vectorEffect="non-scaling-stroke"
        />
      ))}
    </svg>
  );
}

/** The brand mark: a small rosette in a ring, in the current colour. Decoration only. */
export function BrandMark({ className }: { readonly className?: string }) {
  const centre = MARK_SIZE / 2;
  return (
    <svg
      data-decoration="brand-mark"
      aria-hidden="true"
      focusable="false"
      viewBox={`0 0 ${String(MARK_SIZE)} ${String(MARK_SIZE)}`}
      className={cx('block shrink-0', className)}
    >
      {MARK_PATHS.map((path, index) => (
        <path key={index} d={path} fill="none" stroke="currentColor" strokeWidth="0.6" />
      ))}
      <circle
        cx={centre}
        cy={centre}
        r={centre - 0.75}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.2"
      />
    </svg>
  );
}
