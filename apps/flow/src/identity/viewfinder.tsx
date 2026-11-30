/**
 * The camera's viewfinder stage: dark in both variants (`--ov-stage`, the operator's primary deepened
 * to near black under a theme set), with the guide of its shape: a dashed ID-1 frame for a document
 * (and a band across a licence's barcode, Phase 12A F4) or an oval for a face, corner marks, and the
 * rest of the picture dimmed. Before the camera opens the same stage stands `idle`, hidden from
 * assistive technology, to show where the photo goes.
 *
 * The guide's geometry is the one `lib/photo-check.ts` (`guideInView`) reads back: a document frame
 * 85% of the stage's width at 86:54, centred, over a video drawn with `object-contain`.
 */
import { cx } from '@openverify/ui';
import type { ReactNode, Ref } from 'react';
import { iconDirectionClass } from '../i18n/icon-direction';
import { CornerMarks } from './ornaments';

export type ViewfinderShape = 'document' | 'face';

const FRAME_CLASSES: Record<ViewfinderShape, string> = {
  document: 'aspect-[86/54] w-[85%] rounded-[4.5%/7.2%]',
  face: 'aspect-[3/4] h-[78%] rounded-[50%]',
};

export interface ViewfinderProps {
  readonly shape: ViewfinderShape;
  /** Phase 12A F4: an ID's back, framed for its barcode. */
  readonly barcode?: boolean;
  /** No camera yet: the stage only shows where the photo goes, and is hidden from assistive tech. */
  readonly idle?: boolean;
  readonly className?: string;
  /** The video, drawn under the guide. */
  readonly children?: ReactNode;
  /** What sits over the guide (a guidance message). */
  readonly overlay?: ReactNode;
  /** The stage, whose size the document capture reads (`captureDocument`'s view). */
  readonly ref?: Ref<HTMLDivElement>;
}

function ViewfinderGuide({
  shape,
  barcode,
  idle,
}: {
  readonly shape: ViewfinderShape;
  readonly barcode: boolean;
  readonly idle: boolean;
}) {
  return (
    <div
      aria-hidden="true"
      data-guide={shape}
      className="pointer-events-none absolute inset-0 flex items-center justify-center"
    >
      <div data-frame className={cx('ov-scrim relative', FRAME_CLASSES[shape])}>
        <div className="absolute inset-0 rounded-[inherit] border-[1.5px] border-dashed border-(--ov-stage-ink)/85" />
        {shape === 'document' && <CornerMarks className="-inset-[5px] text-(--ov-stage-ink)" />}
        {/* Phase 12A F4: where a licence's PDF417 usually lies, across the lower half. */}
        {barcode && (
          <div
            aria-hidden="true"
            data-guide-band="barcode"
            className="absolute inset-x-[6%] top-[42%] bottom-[12%] rounded-sm border-2 border-dashed border-(--ov-stage-ink)/80"
          />
        )}
        {idle && (
          <div className="absolute inset-0 flex items-center justify-center text-(--ov-stage-ink)/55">
            <IdleGlyph shape={shape} />
          </div>
        )}
      </div>
    </div>
  );
}

/** What the frame waits for: a card, or a face. */
function IdleGlyph({ shape }: { readonly shape: ViewfinderShape }) {
  return shape === 'document' ? (
    <svg
      data-icon="document-outline"
      viewBox="0 0 86 54"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.2"
      strokeLinecap="round"
      className={cx('w-[46%] opacity-70', iconDirectionClass('document-outline'))}
    >
      <rect x="1" y="1" width="84" height="52" rx="4" strokeDasharray="2 3" />
      <rect x="8" y="12" width="17" height="22" rx="1.5" />
      <path d="M32 15h30M32 22h22M32 29h26M8 44h70" />
    </svg>
  ) : (
    <svg
      data-icon="pose-center"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="0.9"
      strokeLinecap="round"
      className={cx('w-[44%] opacity-70', iconDirectionClass('pose-center'))}
    >
      <path d="M12 3.2c-3.6 0-6 2.8-6 6.6 0 4.4 2.8 8.4 6 8.4s6-4 6-8.4c0-3.8-2.4-6.6-6-6.6Z" />
      <path d="M9.6 10.4h.01M14.4 10.4h.01M10.2 14.2c1.1.8 2.5.8 3.6 0" />
    </svg>
  );
}

export function Viewfinder({
  shape,
  barcode = false,
  idle = false,
  className,
  children,
  overlay,
  ref,
}: ViewfinderProps) {
  return (
    <div
      ref={ref}
      data-stage={shape}
      data-idle={idle ? '' : undefined}
      aria-hidden={idle ? 'true' : undefined}
      className={cx(
        'relative isolate overflow-hidden rounded-md bg-(--ov-stage) text-(--ov-stage-ink)',
        className,
      )}
    >
      {children}
      <ViewfinderGuide shape={shape} barcode={barcode} idle={idle} />
      {overlay}
    </div>
  );
}
