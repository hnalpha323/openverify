/**
 * The header's tile progress: which of the session's steps the person is on, read from the step
 * list the session serves (`flow.steps`) and the position the server gave (`resolveFlowPosition`).
 * The client still decides nothing (C151): this only counts. A position the list does not name (a
 * step only a spec-2 client is served, a halted or expired inquiry, a failure) shows no progress
 * rather than a made-up count.
 */
import type { FlowSessionResponse } from '@openverify/contracts';
import type { FlowPosition } from '../flow/flow-position';

export interface FlowProgress {
  /** 1-based. */
  readonly current: number;
  readonly total: number;
}

/** The step id a position stands on, `'completion'` for a completion without a step, or `null`. */
function positionStep(position: FlowPosition): string | null {
  switch (position.kind) {
    case 'waiting':
      return position.stepId;
    case 'completion':
      return position.step?.id ?? 'completion';
    case 'halted':
    case 'expired':
    case 'failure':
      return null;
    default:
      return position.step.id;
  }
}

/** Where the person is among the steps they go through, or `null` when that cannot be said. */
export function flowProgress(
  session: FlowSessionResponse,
  position: FlowPosition | null,
): FlowProgress | null {
  if (position === null) {
    return null;
  }
  const stepId = positionStep(position);
  if (stepId === null) {
    return null;
  }
  // The steps a person goes through: a failure is an end they should never reach, and a
  // projection's placeholder is not a step of its own.
  const steps = session.flow.steps.filter(
    (step) => step.type !== 'failure' && step.type !== 'server-continuation',
  );
  const total = steps.length;
  if (total < 2) {
    return null;
  }
  const index =
    position.kind === 'completion' && position.step === null
      ? total - 1
      : steps.findIndex((step) => step.id === stepId);
  return index < 0 ? null : { current: index + 1, total };
}
