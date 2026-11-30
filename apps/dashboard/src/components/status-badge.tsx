import type { CheckStatus, InquiryStatus, VerificationStatus } from '@openverify/core';
import { cx } from '@openverify/ui';
import {
  CHECK_STATUS_LABELS,
  INQUIRY_STATUS_LABELS,
  VERIFICATION_STATUS_LABELS,
} from '../lib/labels';

export { INQUIRY_STATUS_LABELS };

/**
 * A badge's colour; the label always carries the meaning. `review` is reserved for "Needs
 * review" (C30.4), so it never looks like a retry request.
 */
export type BadgeTone = 'neutral' | 'progress' | 'success' | 'attention' | 'review' | 'danger';
type Tone = BadgeTone;

// The label always carries the meaning; the ink and the outline only reinforce it: a dashed outline
// for a state that asks nothing of the operator, a solid one for a decision or a state to act on.
const TONE_CLASSES: Record<Tone, { readonly outline: string; readonly ink: string }> = {
  neutral: { outline: 'border-dashed', ink: 'border-control text-ink-muted' },
  progress: { outline: 'border-solid', ink: 'border-primary text-primary' },
  success: { outline: 'border-solid', ink: 'border-pass text-pass' },
  attention: { outline: 'border-solid', ink: 'border-warn text-warn' },
  review: { outline: 'border-solid', ink: 'border-stamp text-stamp' },
  danger: { outline: 'border-solid', ink: 'border-danger text-danger' },
};

const CHIP =
  'inline-flex items-center rounded-sm border bg-surface px-1.5 py-px text-[0.6875rem] leading-4 font-semibold tracking-[0.08em] whitespace-nowrap uppercase';

// The case file's verdict: a rubber stamp, set at a slight angle, that lands once (globals.css).
const STAMP =
  'ov-stamp-land inline-flex -rotate-3 items-center rounded-sm border-[3px] border-double bg-surface px-3 py-1 text-sm leading-5 font-extrabold tracking-[0.16em] whitespace-nowrap uppercase';

// Decisions are coloured; states that need no operator action stay neutral or blue.
const INQUIRY_TONES: Record<InquiryStatus, Tone> = {
  created: 'neutral',
  pending: 'progress',
  completed: 'progress',
  failed: 'danger',
  expired: 'neutral',
  approved: 'success',
  declined: 'danger',
  needs_review: 'review',
};

const VERIFICATION_TONES: Record<VerificationStatus, Tone> = {
  initiated: 'neutral',
  confirmed: 'progress',
  submitted: 'progress',
  passed: 'success',
  failed: 'danger',
  requires_retry: 'attention',
  canceled: 'neutral',
  skipped: 'neutral',
  needs_review: 'review',
};

const CHECK_TONES: Record<CheckStatus, Tone> = {
  passed: 'success',
  failed: 'danger',
  not_applicable: 'neutral',
  pending: 'attention',
};

/**
 * The console's status chip: every status badge renders it (Workflow 2D K004). An outlined,
 * squared, uppercase chip; with `stamp`, the case file's verdict stamp.
 */
export function Badge({
  status,
  label,
  tone,
  stamp = false,
}: {
  readonly status: string;
  readonly label: string;
  readonly tone: BadgeTone;
  readonly stamp?: boolean;
}) {
  const { outline, ink } = TONE_CLASSES[tone];
  return (
    <span
      data-status={status}
      data-tone={tone}
      data-stamp={stamp ? 'true' : undefined}
      className={stamp ? cx(STAMP, ink) : cx(CHIP, outline, ink)}
    >
      {label}
    </span>
  );
}

export function InquiryStatusBadge({
  status,
  stamp = false,
}: {
  readonly status: InquiryStatus;
  /** The case file's verdict stamp rather than a chip. */
  readonly stamp?: boolean;
}) {
  return (
    <Badge
      status={status}
      label={INQUIRY_STATUS_LABELS[status]}
      tone={INQUIRY_TONES[status]}
      stamp={stamp}
    />
  );
}

export function VerificationStatusBadge({ status }: { readonly status: VerificationStatus }) {
  return (
    <Badge
      status={status}
      label={VERIFICATION_STATUS_LABELS[status]}
      tone={VERIFICATION_TONES[status]}
    />
  );
}

export function CheckStatusBadge({ status }: { readonly status: CheckStatus }) {
  return <Badge status={status} label={CHECK_STATUS_LABELS[status]} tone={CHECK_TONES[status]} />;
}
