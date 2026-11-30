import { cx } from '@openverify/ui';
import type { ReactNode } from 'react';
import { RedactedValue } from './lifecycle/redacted-value';
import { HiddenValue } from './masked-value';
import { RenditionImage } from './rendition-image';

/**
 * How the images can be shown: `visible` through the file proxy; `hidden` when the operator lacks
 * `pii:view` or `inquiries:read` (C15: the content answers 403); `redacted` once the inquiry is
 * redacted (C16: 410).
 */
export type VerificationMedia = 'visible' | 'hidden' | 'redacted';

/** The dashboard's own route that streams a file through the API with the session cookie. */
export function fileContentPath(id: string): string {
  return `/files/${encodeURIComponent(id)}/content`;
}

/**
 * The dashboard's route that streams a file's rendition (C135.3, decision 63): the image re-encoded
 * without metadata, which every image view shows. The content route stays for downloads (a PDF).
 */
export function fileRenditionPath(id: string): string {
  return `/files/${encodeURIComponent(id)}/rendition`;
}

const FRAME =
  'relative flex max-w-full items-center justify-center overflow-hidden rounded-md border border-control/50 bg-canvas';

/**
 * The frames an image can sit in: `id-1`, the ID-1 card format (ISO/IEC 7810: 85.60 × 53.98 mm)
 * for a side of an identity document; `portrait`, 3:4 for a selfie pose.
 */
const FRAMES = {
  'id-1': { box: 'aspect-[85.6/53.98] w-72', caption: 'micro-label flex flex-col' },
  portrait: { box: 'aspect-[3/4] w-36', caption: 'flex flex-col text-xs text-ink-muted' },
} as const;

export type ImageFrame = keyof typeof FRAMES;

const CORNERS = [
  'start-1.5 top-1.5 border-s-2 border-t-2',
  'end-1.5 top-1.5 border-e-2 border-t-2',
  'start-1.5 bottom-1.5 border-s-2 border-b-2',
  'end-1.5 bottom-1.5 border-e-2 border-b-2',
] as const;

/** A viewfinder's corner marks around a framed document side: decoration only. */
function Corners() {
  return (
    <>
      {CORNERS.map((corner) => (
        <span
          key={corner}
          data-decoration="corner"
          aria-hidden="true"
          className={`pointer-events-none absolute size-3 border-primary/70 ${corner}`}
        />
      ))}
    </>
  );
}

/** What stands in for an image that is not shown: "Hidden" or "Redacted". */
function Withheld({
  media,
  hiddenExplanation,
}: {
  readonly media: Exclude<VerificationMedia, 'visible'>;
  readonly hiddenExplanation?: string | undefined;
}) {
  return media === 'hidden' ? <HiddenValue explanation={hiddenExplanation} /> : <RedactedValue />;
}

/**
 * One uploaded image as the media allow it: its rendition through the file proxy (C135.3), with a
 * "preparing" placeholder while it is made, or "Hidden" or "Redacted". A side of an identity
 * document (`frame="id-1"`) or a selfie pose (`frame="portrait"`) sits in a frame of its proportions
 * with corner marks, whatever is shown in it.
 */
export function VerificationImage({
  fileId,
  alt,
  media,
  caption,
  hiddenExplanation,
  frame,
}: {
  readonly fileId: string;
  readonly alt: string;
  readonly media: VerificationMedia;
  readonly caption: ReactNode;
  /** Why a `hidden` image is hidden, when not for want of `pii:view` (Workflow 2E E001). */
  readonly hiddenExplanation?: string | undefined;
  /** The frame the image sits in (`FRAMES`); none for any other image. */
  readonly frame?: ImageFrame | undefined;
}) {
  if (frame !== undefined) {
    return (
      <figure className="flex flex-col gap-1.5">
        <div data-frame={frame} className={cx(FRAME, FRAMES[frame].box)}>
          {media === 'visible' ? (
            <RenditionImage
              src={fileRenditionPath(fileId)}
              alt={alt}
              className="h-full w-full object-contain"
              placeholderClassName="absolute inset-0 w-auto! min-h-0! rounded-none! border-0!"
            />
          ) : (
            <Withheld media={media} hiddenExplanation={hiddenExplanation} />
          )}
          <Corners />
        </div>
        <figcaption className={FRAMES[frame].caption}>{caption}</figcaption>
      </figure>
    );
  }
  return (
    <figure className="flex flex-col gap-1">
      {media === 'visible' ? (
        <RenditionImage
          src={fileRenditionPath(fileId)}
          alt={alt}
          className="h-48 w-auto max-w-full rounded-md border border-line bg-canvas object-contain"
        />
      ) : (
        <div className="flex h-24 w-32 items-center justify-center rounded-md border border-dashed border-control/60 bg-canvas">
          <Withheld media={media} hiddenExplanation={hiddenExplanation} />
        </div>
      )}
      <figcaption className="flex flex-col text-xs text-ink-muted">{caption}</figcaption>
    </figure>
  );
}
