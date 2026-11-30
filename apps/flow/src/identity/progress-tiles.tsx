/**
 * The header's tile progress: a row of small rectangular tiles (done, current, to come) and the
 * count in mono, `02/04`. Decoration beside the screen's own heading, which names the step for
 * assistive technology, so the row is `aria-hidden`. A flow too long for tiles keeps the count.
 */
import { cx } from '@openverify/ui';
import type { FlowProgress } from './flow-progress';

/** More steps than this are counted, not drawn. */
const MAX_TILES = 12;

const TILE_CLASSES = {
  done: 'bg-ink',
  current: 'bg-primary',
  todo: 'bg-line',
} as const;

const two = (value: number) => String(value).padStart(2, '0');

export function ProgressTiles({ progress }: { readonly progress: FlowProgress | null }) {
  if (progress === null) {
    return null;
  }
  const { current, total } = progress;
  const tiles =
    total <= MAX_TILES
      ? Array.from({ length: total }, (_, index) =>
          index + 1 < current ? 'done' : index + 1 === current ? 'current' : 'todo',
        )
      : [];

  return (
    <div aria-hidden="true" data-ornament="progress" className="flex items-center gap-3">
      <ol className="flex min-w-0 flex-1 gap-1">
        {tiles.map((state, index) => (
          <li
            // The tiles are fixed for a session: their order is their identity.
            key={index}
            data-tile={state}
            className={cx(
              'h-1.5 flex-1 rounded-[1.5px] transition-colors duration-300 motion-reduce:transition-none',
              TILE_CLASSES[state],
            )}
          />
        ))}
      </ol>
      <span
        dir="ltr"
        className="font-mono text-[0.6875rem] font-medium tracking-[0.08em] text-ink-muted tabular-nums"
      >
        {`${two(current)}/${two(total)}`}
      </span>
    </div>
  );
}
