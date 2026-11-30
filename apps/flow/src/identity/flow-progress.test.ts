/**
 * The tile progress of the flow's header (docs/tdd/flow-visual-identity.tdd.md): where the person is,
 * read from the session's own step list and the position the server gave. It never guesses: a
 * position the list does not name shows no progress at all.
 */
import { describe, expect, it } from 'vitest';
import { resolveFlowPosition } from '../flow/flow-position';
import { defaultFlow, flowSession, flowVerification } from '../testing/flow-fixtures';
import { flowProgress } from './flow-progress';

function progressOf(session: ReturnType<typeof flowSession>) {
  return flowProgress(session, resolveFlowPosition(session));
}

describe('flowProgress', () => {
  it('counts the steps a person goes through, the completion included and the failure not', () => {
    // The default template: consent, government ID, selfie, completion (and failure).
    expect(progressOf(flowSession())).toEqual({ current: 1, total: 4 });
  });

  it('follows the position through the capture steps to the completion', () => {
    expect(progressOf(flowSession({ consent: true }))).toEqual({ current: 2, total: 4 });
    expect(
      progressOf(
        flowSession({
          consent: true,
          verifications: [flowVerification('government_id', 'passed')],
        }),
      ),
    ).toEqual({ current: 3, total: 4 });
    expect(progressOf(flowSession({ status: 'completed' }))).toEqual({ current: 4, total: 4 });
  });

  it('keeps the step while its attempt is being processed', () => {
    const session = flowSession({
      consent: true,
      verifications: [flowVerification('government_id', 'submitted')],
    });

    expect(resolveFlowPosition(session).kind).toBe('processing');
    expect(progressOf(session)).toEqual({ current: 2, total: 4 });
  });

  it('shows none on a failure, an expiry or a halt: there is nothing left to count', () => {
    expect(progressOf(flowSession({ status: 'failed' }))).toBeNull();
    expect(progressOf(flowSession({ status: 'expired' }))).toBeNull();
    expect(flowProgress(flowSession(), { kind: 'halted' })).toBeNull();
    expect(flowProgress(flowSession(), null)).toBeNull();
  });

  it('shows none for a step the list does not name, rather than a made-up count', () => {
    expect(
      flowProgress(flowSession(), { kind: 'waiting', stepId: 'not-listed', retryAfterMs: 2_000 }),
    ).toBeNull();
    expect(
      flowProgress(flowSession(), { kind: 'waiting', stepId: 'selfie', retryAfterMs: 2_000 }),
    ).toEqual({ current: 3, total: 4 });
  });

  it('shows none for a flow of one step, which needs no progress', () => {
    const flow = defaultFlow();
    const single = {
      ...flow,
      steps: flow.steps.filter((step) => step.type === 'completion'),
      transitions: [],
    };

    expect(progressOf(flowSession({ flow: single, status: 'completed' }))).toBeNull();
  });
});
